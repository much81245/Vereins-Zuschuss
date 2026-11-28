// src/actions/event.actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { eventSchema } from "@/lib/validators/eventSchema";
import {
  SUBSIDY_RATES,
  isAgeEligible,
} from "@/lib/subsidy/calculator";

export interface EventActionState {
  success?: boolean;
  error?: string;
}

function addDaysIso(dateStr: string, days: number): Date {
  const d = new Date(`${dateStr}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export async function createEvent(
  _prevState: EventActionState | undefined,
  formData: FormData
): Promise<EventActionState> {
  const session = await auth();
  if (!session?.user?.clubId || !session.user.id) {
    return { error: "Nicht authentifiziert." };
  }

  const eventType = String(formData.get("eventType") ?? "DAY_CAMP") as
    | "DAY_CAMP"
    | "OVERNIGHT_CAMP";

  const durationRaw = String(formData.get("durationHours") ?? "").trim();
  const overnightRaw = String(formData.get("overnightCount") ?? "").trim();

  const raw = {
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || undefined,
    eventType,
    fundingBody: String(formData.get("fundingBody") ?? "MSJ"),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    durationHours:
      eventType === "DAY_CAMP" && durationRaw
        ? parseFloat(durationRaw)
        : undefined,
    overnightCount:
      eventType === "OVERNIGHT_CAMP" && overnightRaw
        ? parseInt(overnightRaw, 10)
        : undefined,
    location: String(formData.get("location") ?? "").trim() || undefined,
  };

  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const data = parsed.data;
  if (data.eventType === "DAY_CAMP" && (!data.durationHours || data.durationHours < 2)) {
    return { error: "Tagesmaßnahmen müssen mindestens 2 Stunden dauern." };
  }

  // 6-Wochen-Frist (42 Tage nach Maßnahmenende)
  const submissionDeadline = addDaysIso(data.endDate, 42);

  let createdId = "";
  try {
    const created = await db.orm.public.Event.create({
      title: data.title,
      description: data.description ?? null,
      eventType: data.eventType,
      fundingBody: data.fundingBody,
      startDate: data.startDate,
      endDate: data.endDate,
      durationHours: data.durationHours ?? null,
      overnightCount: data.overnightCount ?? null,
      location: data.location ?? null,
      clubId: session.user.clubId,
      managerId: session.user.id,
      submissionDeadline,
      calculatedTotal: "0.00",
      participantCount: 0,
      supervisorCount: 0,
    });
    createdId = created.id;
  } catch (err) {
    console.error("[createEvent] Fehler:", err);
    return { error: "Maßnahme konnte nicht angelegt werden." };
  }

  revalidatePath("/events");
  revalidatePath("/dashboard");
  redirect(`/events/${createdId}`);
}

/** Berechnet Summen & Zähler für ein Event neu */
async function recalculateEventTotals(eventId: string) {
  const ev = await db.orm.public.Event.where({ id: eventId }).first();
  if (!ev) return;

  const entries = await db.orm.public.DailyAttendance
    .where({ eventId })
    .select("participantId", "participantType", "subsidyRate", "subsidyEligible")
    .all();

  const uniqueParticipants = new Set(
    entries
      .filter((e) => e.participantType === "PARTICIPANT")
      .map((e) => e.participantId)
  );
  const uniqueSupervisors = new Set(
    entries
      .filter((e) => e.participantType === "SUPERVISOR")
      .map((e) => e.participantId)
  );

  let total = 0;
  if (ev.eventType === "DAY_CAMP") {
    for (const entry of entries) {
      if (entry.subsidyEligible) {
        total += Number(entry.subsidyRate);
      }
    }
  } else {
    // Übernachtungsfreizeit: pro einzigartigem förderfähigen Teilnehmer max. 21 Nächte × 12 €
    const eligibleIds = new Set(
      entries
        .filter((e) => e.participantType === "PARTICIPANT" && e.subsidyEligible)
        .map((e) => e.participantId)
    );
    const nights = Math.min(
      ev.overnightCount ?? 0,
      SUBSIDY_RATES.MAX_OVERNIGHTS
    );
    total = eligibleIds.size * nights * SUBSIDY_RATES.OVERNIGHT;
  }

  await db.orm.public.Event.where({ id: eventId }).update({
    participantCount: uniqueParticipants.size,
    supervisorCount: uniqueSupervisors.size,
    calculatedTotal: total.toFixed(2),
  });
}

export async function addAttendanceEntry(input: {
  eventId: string;
  participantId: string;
  participantType: "PARTICIPANT" | "SUPERVISOR";
  date: string;
}): Promise<EventActionState> {
  const session = await auth();
  if (!session?.user?.clubId || !session.user.id) {
    return { error: "Nicht authentifiziert." };
  }

  const ev = await db.orm.public.Event
    .where({ id: input.eventId, clubId: session.user.clubId })
    .first();
  if (!ev) return { error: "Maßnahme nicht gefunden." };
  if (ev.isLocked) return { error: "Maßnahme ist bereits gesperrt." };

  const participant = await db.orm.public.Participant
    .where({ id: input.participantId, clubId: session.user.clubId })
    .first();
  if (!participant) return { error: "Teilnehmer nicht gefunden." };

  const existing = await db.orm.public.DailyAttendance
    .where({
      eventId: input.eventId,
      participantId: input.participantId,
      date: input.date,
    })
    .first();
  if (existing) {
    return { error: "Person ist für dieses Datum bereits eingetragen." };
  }

  const dob = new Date(`${String(participant.dateOfBirth).split("T")[0]}T00:00:00Z`);
  const start = new Date(`${String(ev.startDate).split("T")[0]}T00:00:00Z`);
  const eligible =
    input.participantType === "PARTICIPANT" && isAgeEligible(dob, start);

  let subsidyRate = "0.00";
  if (eligible) {
    if (
      ev.eventType === "DAY_CAMP" &&
      (ev.durationHours ?? 0) >= SUBSIDY_RATES.MIN_DURATION_HOURS
    ) {
      subsidyRate = SUBSIDY_RATES.DAY_CAMP.toFixed(2);
    } else if (ev.eventType === "OVERNIGHT_CAMP") {
      subsidyRate = SUBSIDY_RATES.OVERNIGHT.toFixed(2);
    }
  }

  try {
    await db.orm.public.DailyAttendance.create({
      eventId: input.eventId,
      participantId: input.participantId,
      participantType: input.participantType,
      date: input.date,
      isPresent: false,
      subsidyRate,
      subsidyEligible: eligible,
      recordedById: session.user.id,
    });

    await recalculateEventTotals(input.eventId);
    revalidatePath(`/events/${input.eventId}`);
    return { success: true };
  } catch (err) {
    console.error("[addAttendanceEntry] Fehler:", err);
    return { error: "Eintrag konnte nicht hinzugefügt werden." };
  }
}

export async function removeAttendanceEntry(
  eventId: string,
  attendanceId: string
): Promise<EventActionState> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };

  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session.user.clubId })
    .first();
  if (!ev || ev.isLocked) {
    return { error: "Maßnahme nicht gefunden oder bereits gesperrt." };
  }

  const entry = await db.orm.public.DailyAttendance
    .where({ id: attendanceId, eventId })
    .include("signature", (s) => s.select("id"))
    .first();

  if (!entry) return { error: "Eintrag nicht gefunden." };
  if (entry.signature) {
    return { error: "Bereits unterschriebene Einträge können nicht gelöscht werden." };
  }

  await db.orm.public.DailyAttendance.where({ id: attendanceId }).delete();
  await recalculateEventTotals(eventId);
  revalidatePath(`/events/${eventId}`);
  return { success: true };
}
