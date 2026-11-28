// src/actions/participant.actions.ts
"use server";

import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { participantSchema } from "@/lib/validators/participantSchema";
import { detectMunicipalityType } from "@/lib/subsidy/municipalityDetector";
import { writeAudit } from "@/lib/audit";
import { toIsoDate } from "@/lib/events/eventData";
import { sha256Hex } from "@/lib/crypto/fieldEncryption";
import { sendConsentRequestMail } from "@/lib/mail";
import { resolveOrigin } from "@/lib/origin";

export interface ParticipantActionState {
  success?: boolean;
  error?: string;
}

function isUnder16(dateOfBirthStr: string): boolean {
  const dob = new Date(dateOfBirthStr);
  const now = new Date();
  const age =
    now.getFullYear() -
    dob.getFullYear() -
    (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  return age < 16;
}

function computeConsentHash(
  participantId: string,
  guardianName: string,
  consentDateIso: string
): string {
  return createHash("sha256")
    .update(`MSJ-CONSENT-V1|${participantId}|${guardianName}|${consentDateIso}`)
    .digest("hex");
}

export async function createParticipant(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const raw = {
    firstName: String(formData.get("firstName") ?? "").trim(),
    lastName: String(formData.get("lastName") ?? "").trim(),
    dateOfBirth: String(formData.get("dateOfBirth") ?? "").trim(),
    street: String(formData.get("street") ?? "").trim(),
    zip: String(formData.get("zip") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    email: String(formData.get("email") ?? "").trim() || undefined,
  };

  const parsed = participantSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const data = parsed.data;
  const guardianName = String(formData.get("guardianName") ?? "").trim();
  const consentGranted = formData.get("consentGranted") === "on";

  const municipalityType = detectMunicipalityType(data.zip);
  const fullNameSearch = `${data.firstName} ${data.lastName}`.toLowerCase();
  const u16 = isUnder16(data.dateOfBirth);

  try {
    await db.transaction(async (tx) => {
      const participant = await tx.orm.public.Participant.create({
        firstName: data.firstName,
        lastName: data.lastName,
        fullNameSearch,
        dateOfBirth: data.dateOfBirth,
        street: data.street,
        zip: data.zip,
        city: data.city,
        municipalityType,
        phone: data.phone ?? null,
        email: data.email || null,
        clubId: session.user.clubId,
      });

      if (u16 || (consentGranted && guardianName)) {
        const now = new Date();
        const isGranted = consentGranted && guardianName.length >= 2;
        await tx.orm.public.ParticipantConsent.create({
          participantId: participant.id,
          status: isGranted ? "GRANTED" : "PENDING",
          guardianName: guardianName || null,
          consentDate: isGranted ? now : null,
          consentHash: isGranted
            ? computeConsentHash(participant.id, guardianName, now.toISOString())
            : null,
        });
      }
    });

    revalidatePath("/participants");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("[createParticipant] Fehler:", err);
    return { error: "Fehler beim Speichern des Teilnehmers." };
  }
}

export async function grantGuardianConsent(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const participantId = String(formData.get("participantId") ?? "");
  const guardianName = String(formData.get("guardianName") ?? "").trim();

  if (!participantId || guardianName.length < 2) {
    return { error: "Bitte den vollständigen Namen des Erziehungsberechtigten angeben." };
  }

  const participant = await db.orm.public.Participant
    .where({ id: participantId, clubId: session.user.clubId })
    .include("consent", (c) => c.select("id"))
    .first();

  if (!participant) {
    return { error: "Teilnehmer nicht gefunden." };
  }

  const now = new Date();
  const consentHash = computeConsentHash(
    participantId,
    guardianName,
    now.toISOString()
  );

  try {
    if (participant.consent) {
      await db.orm.public.ParticipantConsent
        .where({ participantId })
        .update({
          status: "GRANTED",
          guardianName,
          consentDate: now,
          consentHash,
          revokedAt: null,
        });
    } else {
      await db.orm.public.ParticipantConsent.create({
        participantId,
        status: "GRANTED",
        guardianName,
        consentDate: now,
        consentHash,
      });
    }

    revalidatePath(`/participants/${participantId}`);
    revalidatePath("/participants");
    return { success: true };
  } catch (err) {
    console.error("[grantGuardianConsent] Fehler:", err);
    return { error: "Einwilligung konnte nicht gespeichert werden." };
  }
}

const licenseSchema = z.object({
  participantId: z.string().min(1).max(40),
  type: z.enum([
    "JULEICA",
    "TRAINER_B",
    "TRAINER_C",
    "UEBUNGSLEITER_C",
    "FIRST_AID",
  ]),
  licenseNumber: z.string().max(50).optional(),
  issuedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function addParticipantLicense(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const raw = {
    participantId: String(formData.get("participantId") ?? ""),
    type: String(formData.get("type") ?? ""),
    licenseNumber: String(formData.get("licenseNumber") ?? "").trim() || undefined,
    issuedAt: String(formData.get("issuedAt") ?? ""),
    expiresAt: String(formData.get("expiresAt") ?? "").trim(),
  };

  const parsed = licenseSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Lizenzdaten." };
  }

  const data = parsed.data;
  const participant = await db.orm.public.Participant
    .where({ id: data.participantId, clubId: session.user.clubId })
    .first();

  if (!participant) {
    return { error: "Person nicht gefunden." };
  }

  try {
    await db.orm.public.License.create({
      participantId: data.participantId,
      type: data.type,
      licenseNumber: data.licenseNumber ?? null,
      issuedAt: data.issuedAt,
      expiresAt: data.expiresAt || null,
      isActive: true,
    });

    revalidatePath(`/participants/${data.participantId}`);
    revalidatePath("/participants");
    return { success: true };
  } catch (err) {
    console.error("[addParticipantLicense] Fehler:", err);
    return { error: "Lizenz konnte nicht gespeichert werden." };
  }
}

// ─── Massen-Import (Excel / CSV / PDF / OCR) ─────────────────────────────

const importPersonSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  street: z.string().trim().min(1).max(200),
  zip: z.string().regex(/^\d{5}$/),
  city: z.string().trim().min(1).max(100),
  phone: z.string().max(30).optional().default(""),
  email: z.string().max(200).optional().default(""),
  role: z.enum(["PARTICIPANT", "SUPERVISOR"]),
  juleica: z.string().max(50).optional().default(""),
  guardianName: z.string().max(120).optional().default(""),
  consent: z.boolean().optional().default(false),
});

export interface ImportResult {
  success?: boolean;
  error?: string;
  created: number;
  matched: number;
  attendanceAdded: number;
  rejected: Array<{ index: number; reason: string }>;
}

export async function importParticipants(input: {
  persons: unknown[];
  source: string;
  eventId?: string;
  /** Datum (YYYY-MM-DD) oder "ALL" */
  date?: string;
}): Promise<ImportResult> {
  const empty: ImportResult = { created: 0, matched: 0, attendanceAdded: 0, rejected: [] };
  const session = await auth();
  if (!session?.user?.clubId) return { ...empty, error: "Nicht authentifiziert." };
  if (!Array.isArray(input.persons) || input.persons.length === 0) {
    return { ...empty, error: "Keine Datensätze übergeben." };
  }
  if (input.persons.length > 500) return { ...empty, error: "Maximal 500 Datensätze pro Import." };

  const clubId = session.user.clubId;
  const existing = await db.orm.public.Participant
    .where({ clubId })
    .select("id", "firstName", "lastName", "dateOfBirth")
    .all();
  const keyOf = (f: string, l: string, d: string) =>
    `${f.trim().toLowerCase()}|${l.trim().toLowerCase()}|${d}`;
  const byKey = new Map(
    existing.map((p) => [
      keyOf(p.firstName, p.lastName, toIsoDate(p.dateOfBirth)),
      p.id,
    ])
  );

  const result: ImportResult = { ...empty };
  const idsByRole: Record<"PARTICIPANT" | "SUPERVISOR", string[]> = { PARTICIPANT: [], SUPERVISOR: [] };

  for (let i = 0; i < input.persons.length; i++) {
    const parsed = importPersonSchema.safeParse(input.persons[i]);
    if (!parsed.success) {
      result.rejected.push({ index: i, reason: parsed.error.issues[0]?.path.join(".") + ": ungültig" });
      continue;
    }
    const p = parsed.data;
    const key = keyOf(p.firstName, p.lastName, p.dateOfBirth);
    let id = byKey.get(key);

    if (id) {
      result.matched++;
    } else {
      try {
        id = await db.transaction(async (tx) => {
          const created = await tx.orm.public.Participant.create({
            firstName: p.firstName,
            lastName: p.lastName,
            fullNameSearch: `${p.firstName} ${p.lastName}`.toLowerCase(),
            dateOfBirth: p.dateOfBirth,
            street: p.street,
            zip: p.zip,
            city: p.city,
            municipalityType: detectMunicipalityType(p.zip),
            phone: p.phone || null,
            email: p.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email) ? p.email : null,
            clubId,
          });

          const u16 = isUnder16(p.dateOfBirth);
          const granted = p.consent && p.guardianName.trim().length >= 2;
          if (u16 || granted) {
            const now = new Date();
            await tx.orm.public.ParticipantConsent.create({
              participantId: created.id,
              status: granted ? "GRANTED" : "PENDING",
              guardianName: p.guardianName || null,
              consentDate: granted ? now : null,
              consentHash: granted
                ? computeConsentHash(created.id, p.guardianName, now.toISOString())
                : null,
            });
          }

          if (p.juleica) {
            await tx.orm.public.License.create({
              participantId: created.id,
              type: "JULEICA",
              licenseNumber: p.juleica,
              issuedAt: new Date().toISOString().split("T")[0]!,
              expiresAt: null,
              isActive: true,
            });
          }
          return created.id;
        });
        byKey.set(key, id);
        result.created++;
      } catch (err) {
        console.error("[importParticipants] Fehler:", err);
        result.rejected.push({ index: i, reason: "Speichern fehlgeschlagen" });
        continue;
      }
    }
    if (id && !idsByRole[p.role].includes(id)) idsByRole[p.role].push(id);
  }

  if (input.eventId && input.date) {
    const { addAttendanceBulk } = await import("@/actions/event.actions");
    for (const role of ["SUPERVISOR", "PARTICIPANT"] as const) {
      if (idsByRole[role].length === 0) continue;
      const res = await addAttendanceBulk({
        eventId: input.eventId,
        participantIds: idsByRole[role],
        participantType: role,
        date: input.date,
      });
      result.attendanceAdded += res.added ?? 0;
    }
    revalidatePath(`/events/${input.eventId}`);
  }

  await writeAudit({
    clubId,
    userId: session.user.id,
    action: "PARTICIPANT_IMPORT",
    entity: "Participant",
    details: `${input.source}: ${result.created} neu, ${result.matched} bereits vorhanden, ${result.rejected.length} abgelehnt`,
  });

  revalidatePath("/participants");
  revalidatePath("/dashboard");
  return { ...result, success: true };
}

// ─── DSGVO: Recht auf Löschung (Art. 17) ─────────────────────────────────

export async function deleteParticipantData(participantId: string): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };
  if (session.user.role === "TRAINER") {
    return { error: "Löschungen nimmt die Vereinsvertretung (Vereins-Admin) vor." };
  }

  const participant = await db.orm.public.Participant
    .where({ id: participantId, clubId: session.user.clubId })
    .first();
  if (!participant) return { error: "Person nicht gefunden." };

  const entries = await db.orm.public.DailyAttendance
    .where({ participantId })
    .include("event", (e) => e.select("isLocked", "title", "submittedAt"))
    .all();
  const locked = entries.filter((e) => e.event?.isLocked);
  if (locked.length > 0) {
    const titles = Array.from(new Set(locked.map((e) => e.event!.title))).join(", ");
    return {
      error: `Löschung derzeit nicht möglich: Die Person ist Teil bereits eingereichter Förderanträge (${titles}). Für diese gilt die zuwendungsrechtliche Aufbewahrungspflicht (Art. 17 Abs. 3 lit. b DSGVO). Die Daten werden nach Fristablauf gelöscht.`,
    };
  }

  await db.transaction(async (tx) => {
    if (entries.length > 0) {
      await tx.orm.public.DailyAttendance.where({ participantId }).deleteAll();
    }
    await tx.orm.public.Participant.where({ id: participantId }).delete();
  });

  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "PARTICIPANT_DELETED",
    entity: "Participant",
    entityId: participantId,
    details: `${entries.length} Anwesenheitseinträge entfernt`,
  });
  revalidatePath("/participants");
  return { success: true };
}

// ─── U16-Einwilligung per Eltern-Rundmail anfordern ────────────────────────

export interface ConsentReminderResult {
  error?: string;
  sentCount: number;
  skippedNoEmail: number;
  mailConfigured: boolean;
  links: Array<{ participantId: string; name: string; email: string; consentUrl: string; sent: boolean }>;
}

export async function sendConsentReminderBulk(participantIds: string[]): Promise<ConsentReminderResult> {
  const empty: ConsentReminderResult = { sentCount: 0, skippedNoEmail: 0, mailConfigured: false, links: [] };
  const session = await auth();
  if (!session?.user?.clubId) return { ...empty, error: "Nicht authentifiziert." };
  if (participantIds.length === 0) return { ...empty, error: "Keine Mitglieder ausgewählt." };

  const people = await db.orm.public.Participant
    .where((p) => p.clubId.eq(session.user.clubId))
    .where((p) => p.id.in(participantIds.slice(0, 500)))
    .include("consent", (c) => c.select("status"))
    .select("id", "firstName", "lastName", "dateOfBirth", "email")
    .all();

  const origin = await resolveOrigin();
  const links: ConsentReminderResult["links"] = [];
  let skippedNoEmail = 0;
  let firstError: string | undefined;

  for (const p of people) {
    const u16 = isUnder16(toIsoDate(p.dateOfBirth));
    if (!u16 || p.consent?.status === "GRANTED") continue;
    if (!p.email) {
      skippedNoEmail++;
      continue;
    }

    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = sha256Hex(rawToken);
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const identifier = `consent:${p.id}`;

    await db.orm.public.VerificationToken.where({ identifier }).deleteAll();
    await db.orm.public.VerificationToken.create({ identifier, token: tokenHash, expires });

    const consentUrl = `${origin}/consent/${rawToken}`;
    const childName = `${p.firstName} ${p.lastName}`;
    try {
      const mailRes = await sendConsentRequestMail({
        to: p.email,
        childName,
        clubName: session.user.clubName,
        consentUrl,
      });
      links.push({
        participantId: p.id,
        name: childName,
        email: p.email,
        consentUrl,
        sent: mailRes.sent,
      });
    } catch (err) {
      if (!firstError) {
        firstError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  if (links.length > 0) {
    await writeAudit({
      clubId: session.user.clubId,
      userId: session.user.id,
      action: "CONSENT_REMINDER_SENT",
      entity: "Participant",
      details: `${links.filter((l) => l.sent).length} E-Mail(s) an Eltern gesendet, ${links.length} Link(s) erzeugt`,
    });
  }

  const mailConfigured = links.some((l) => l.sent);
  return {
    error: links.length === 0 && firstError ? `Versand fehlgeschlagen: ${firstError}` : undefined,
    sentCount: links.filter((l) => l.sent).length,
    skippedNoEmail,
    mailConfigured,
    links,
  };
}

export async function submitConsentByToken(
  rawToken: string,
  guardianName: string
): Promise<ParticipantActionState> {
  const cleanName = guardianName.trim();
  if (!rawToken || rawToken.length < 16) return { error: "Ungültiger Link." };
  if (cleanName.length < 2) {
    return { error: "Bitte den vollständigen Namen des Erziehungsberechtigten eingeben." };
  }

  const tokenHash = sha256Hex(rawToken);
  const record = await db.orm.public.VerificationToken.where({ token: tokenHash }).first();
  if (!record || !record.identifier.startsWith("consent:") || new Date(String(record.expires)) < new Date()) {
    return { error: "Dieser Einwilligungs-Link wurde bereits verwendet oder ist abgelaufen." };
  }

  const participantId = record.identifier.slice(8);
  const participant = await db.orm.public.Participant
    .where({ id: participantId })
    .include("consent", (c) => c.select("id"))
    .first();
  if (!participant) return { error: "Mitglied nicht mehr gefunden." };

  const now = new Date();
  const consentHash = computeConsentHash(participantId, cleanName, now.toISOString());

  await db.transaction(async (tx) => {
    if (participant.consent) {
      await tx.orm.public.ParticipantConsent.where({ participantId }).update({
        status: "GRANTED",
        guardianName: cleanName,
        consentDate: now,
        consentHash,
        revokedAt: null,
      });
    } else {
      await tx.orm.public.ParticipantConsent.create({
        participantId,
        status: "GRANTED",
        guardianName: cleanName,
        consentDate: now,
        consentHash,
      });
    }
    await tx.orm.public.VerificationToken.where({ token: tokenHash }).deleteAll();
  });

  revalidatePath("/participants");
  revalidatePath(`/participants/${participantId}`);
  return { success: true };
}
