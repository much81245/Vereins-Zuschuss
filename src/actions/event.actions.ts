// src/actions/event.actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { eventSchema } from "@/lib/validators/eventSchema";
import { isAgeEligible } from "@/lib/subsidy/calculator";
import { getProgram } from "@/lib/subsidy/programs";
import { eventDays, toIsoDate } from "@/lib/events/eventData";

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
    const program = getProgram(ev.fundingBody);
    const nights = Math.min(ev.overnightCount ?? 0, program.limits.maxOvernights);
    total = eligibleIds.size * nights * program.rates.overnight;
  }

  await db.orm.public.Event.where({ id: eventId }).update({
    participantCount: uniqueParticipants.size,
    supervisorCount: uniqueSupervisors.size,
    calculatedTotal: total.toFixed(2),
  });
}

export interface AddAttendanceResult extends EventActionState {
  added?: number;
  skipped?: number;
}

/**
 * Trägt eine oder mehrere Personen für einen Tag oder alle Tage der Maßnahme ein.
 * Wird von Fast-Search, Drag & Drop und dem Excel/PDF/OCR-Import genutzt.
 */
export async function addAttendanceBulk(input: {
  eventId: string;
  participantIds: string[];
  participantType: "PARTICIPANT" | "SUPERVISOR";
  /** einzelnes Datum oder "ALL" für alle Tage der Maßnahme */
  date: string;
}): Promise<AddAttendanceResult> {
  const session = await auth();
  if (!session?.user?.clubId || !session.user.id) {
    return { error: "Nicht authentifiziert." };
  }
  if (input.participantIds.length === 0) return { error: "Keine Personen ausgewählt." };
  if (input.participantIds.length > 500) return { error: "Maximal 500 Personen pro Vorgang." };

  const ev = await db.orm.public.Event
    .where({ id: input.eventId, clubId: session.user.clubId })
    .first();
  if (!ev) return { error: "Maßnahme nicht gefunden." };
  if (ev.isLocked) return { error: "Maßnahme ist bereits eingereicht und gesperrt." };

  const startIso = toIsoDate(ev.startDate);
  const endIso = toIsoDate(ev.endDate);
  const allDays = eventDays(startIso, endIso);
  const dates = input.date === "ALL" ? allDays : [input.date];
  if (dates.some((d) => !allDays.includes(d))) {
    return { error: "Datum liegt außerhalb des Maßnahmenzeitraums." };
  }

  const participants = await db.orm.public.Participant
    .where((p) => p.clubId.eq(session.user.clubId))
    .where((p) => p.id.in(input.participantIds))
    .select("id", "dateOfBirth")
    .all();
  if (participants.length === 0) return { error: "Teilnehmer nicht gefunden." };

  const existing = await db.orm.public.DailyAttendance
    .where({ eventId: input.eventId })
    .select("participantId", "date")
    .all();
  const existingKeys = new Set(existing.map((e) => `${e.participantId}|${toIsoDate(e.date)}`));

  const program = getProgram(ev.fundingBody);
  const start = new Date(`${startIso}T00:00:00Z`);
  let added = 0;
  let skipped = 0;

  try {
    await db.transaction(async (tx) => {
      for (const participant of participants) {
        const dob = new Date(`${toIsoDate(participant.dateOfBirth)}T00:00:00Z`);
        const eligible =
          input.participantType === "PARTICIPANT" &&
          isAgeEligible(dob, start, ev.fundingBody);

        let subsidyRate = "0.00";
        if (eligible) {
          if (
            ev.eventType === "DAY_CAMP" &&
            (ev.durationHours ?? 0) >= program.limits.minDurationHours
          ) {
            subsidyRate = program.rates.dayCamp.toFixed(2);
          } else if (ev.eventType === "OVERNIGHT_CAMP") {
            subsidyRate = program.rates.overnight.toFixed(2);
          }
        }

        for (const date of dates) {
          if (existingKeys.has(`${participant.id}|${date}`)) {
            skipped++;
            continue;
          }
          await tx.orm.public.DailyAttendance.create({
            eventId: input.eventId,
            participantId: participant.id,
            participantType: input.participantType,
            date,
            isPresent: false,
            subsidyRate,
            subsidyEligible: eligible,
            recordedById: session.user.id,
          });
          existingKeys.add(`${participant.id}|${date}`);
          added++;
        }
      }
    });
  } catch (err) {
    console.error("[addAttendanceBulk] Fehler:", err);
    return { error: "Einträge konnten nicht hinzugefügt werden." };
  }

  await recalculateEventTotals(input.eventId);
  revalidatePath(`/events/${input.eventId}`);
  return {
    success: true,
    added,
    skipped,
    error:
      added === 0 && skipped > 0
        ? "Person(en) sind für dieses Datum bereits eingetragen."
        : undefined,
  };
}

export async function addAttendanceEntry(input: {
  eventId: string;
  participantId: string;
  participantType: "PARTICIPANT" | "SUPERVISOR";
  date: string;
}): Promise<AddAttendanceResult> {
  return addAttendanceBulk({
    eventId: input.eventId,
    participantIds: [input.participantId],
    participantType: input.participantType,
    date: input.date,
  });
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

  await db.orm.public.VerificationToken.where({ identifier: `sign:${attendanceId}` }).deleteAll();
  await db.orm.public.DailyAttendance.where({ id: attendanceId }).delete();
  await recalculateEventTotals(eventId);
  revalidatePath(`/events/${eventId}`);
  return { success: true };
}

/** Entfernt alle Einträge einer Person in einer Maßnahme (zusammengefasste Mehrtages-Ansicht). */
export async function removeAttendancePerson(
  eventId: string,
  participantId: string
): Promise<EventActionState> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };

  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session.user.clubId })
    .first();
  if (!ev || ev.isLocked) {
    return { error: "Maßnahme nicht gefunden oder bereits gesperrt." };
  }

  const entries = await db.orm.public.DailyAttendance
    .where({ eventId, participantId })
    .include("signature", (s) => s.select("id"))
    .all();

  if (entries.length === 0) return { error: "Eintrag nicht gefunden." };
  if (entries.some((e) => e.signature !== null)) {
    return { error: "Bereits unterschriebene Einträge können nicht gelöscht werden." };
  }

  for (const e of entries) {
    await db.orm.public.VerificationToken.where({ identifier: `sign:${e.id}` }).deleteAll();
  }
  await db.orm.public.DailyAttendance.where({ eventId, participantId }).deleteAll();
  await recalculateEventTotals(eventId);
  revalidatePath(`/events/${eventId}`);
  return { success: true };
}
