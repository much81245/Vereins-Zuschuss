// src/actions/signature.actions.ts
"use server";

import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { encryptField, isValidSignaturePng, sha256Hex } from "@/lib/crypto/fieldEncryption";
import { computeSignatureHash, verifySignatureHash } from "@/lib/crypto/signatureHash";
import { formatDateDe, toIsoDate } from "@/lib/events/eventData";
import { sendSignatureLinkMail } from "@/lib/mail";
import { resolveOrigin } from "@/lib/origin";
import { writeAudit } from "@/lib/audit";
import type { SignaturePayload, SignatureResult, IntegrityDetail, Stroke } from "@/types/signature.types";

// ─── Zod Validierungs-Schema ──────────────────────────────────

const StrokePointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  pressure: z.number().min(0).max(1),
  timestamp: z.number().nonnegative(),
});

const StrokeSchema = z.object({
  points: z.array(StrokePointSchema).min(2),
  duration: z.number().nonnegative(),
  avgSpeed: z.number().nonnegative(),
});

const SignatureCoreSchema = z.object({
  strokes: z
    .array(StrokeSchema)
    .min(1, "Mindestens 1 Strich erforderlich")
    .max(500, "Zu viele Striche – bitte erneut unterschreiben"),
  clientTimestamp: z.number().positive(),
  deviceHint: z.string().max(100).optional(),
  imageDataUrl: z.string().max(400_000).optional(),
});

const SignaturePayloadSchema = SignatureCoreSchema.extend({
  attendanceId: z.string().min(1).max(40),
  eventId: z.string().min(1).max(40),
  participantId: z.string().min(1).max(40),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// ─── Hilfsfunktionen ─────────────────────────────────────────

function hashPII(value: string): string {
  const salt = process.env.PII_SALT ?? "msj-app-default-salt";
  return createHash("sha256").update(value + salt).digest("hex");
}

function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

async function persistSignature(opts: {
  attendanceId: string;
  eventId: string;
  participantId: string;
  eventDate: string;
  strokes: Stroke[];
  deviceHint?: string;
  imageDataUrl?: string;
  requestMeta?: { ip?: string; userAgent?: string };
  deleteTokenHash?: string;
}): Promise<SignatureResult> {
  const totalPoints = opts.strokes.reduce((sum, s) => sum + s.points.length, 0);
  if (totalPoints < 10) {
    return {
      success: false,
      error: "Unterschrift zu einfach – bitte vollständig unterschreiben",
    };
  }

  const now = new Date();
  const ntpTimestamp = now.toISOString();

  // Letzten Hash für Chain ermitteln (innerhalb des Events)
  const eventAttendances = await db.orm.public.DailyAttendance
    .where({ eventId: opts.eventId })
    .include("signature", (s) => s.select("signatureHash", "createdAt"))
    .all();

  const existingSignatures = eventAttendances
    .map((a) => a.signature)
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => toIsoString(b.createdAt).localeCompare(toIsoString(a.createdAt)));

  const lastSignature = existingSignatures[0] ?? null;

  const { signatureHash, strokeDataHash } = computeSignatureHash({
    eventId: opts.eventId,
    participantId: opts.participantId,
    eventDate: opts.eventDate,
    ntpTimestamp,
    strokeData: opts.strokes,
    previousHash: lastSignature?.signatureHash ?? null,
  });

  const strokeCount = opts.strokes.length;
  const avgStrokeSpeed =
    opts.strokes.reduce((sum, s) => sum + s.avgSpeed, 0) / strokeCount;

  const ipHash = opts.requestMeta?.ip ? hashPII(opts.requestMeta.ip) : undefined;
  const uaHash = opts.requestMeta?.userAgent ? hashPII(opts.requestMeta.userAgent) : undefined;

  const imageOk = isValidSignaturePng(opts.imageDataUrl);
  const imageCipher = imageOk ? encryptField(opts.imageDataUrl!) : null;
  const imageHash = imageOk ? sha256Hex(opts.imageDataUrl!) : null;

  try {
    await db.transaction(async (tx) => {
      await tx.orm.public.SignatureRecord.create({
        attendanceId: opts.attendanceId,
        signatureHash,
        strokeDataHash,
        signedAt: now,
        strokeCount,
        avgStrokeSpeed,
        deviceHint: opts.deviceHint ?? null,
        ipHash: ipHash ?? null,
        uaHash: uaHash ?? null,
        previousHash: lastSignature?.signatureHash ?? null,
        imageCipher,
        imageHash,
      });

      // Bei mehrtägigen Maßnahmen alle Tage dieser Person als anwesend markieren
      const personEntries = await tx.orm.public.DailyAttendance
        .where({ eventId: opts.eventId, participantId: opts.participantId })
        .select("id")
        .all();

      for (const entry of personEntries) {
        await tx.orm.public.DailyAttendance
          .where({ id: entry.id })
          .update({ isPresent: true });
        await tx.orm.public.VerificationToken
          .where({ identifier: `sign:${entry.id}` })
          .deleteAll();
      }

      if (opts.deleteTokenHash) {
        await tx.orm.public.VerificationToken
          .where({ token: opts.deleteTokenHash })
          .deleteAll();
      }
    });

    revalidatePath(`/events/${opts.eventId}`);
    revalidatePath(`/events/${opts.eventId}/export`);
    revalidatePath("/dashboard");

    return {
      success: true,
      hashPreview: signatureHash.substring(0, 8).toUpperCase(),
      signedAt: ntpTimestamp,
    };
  } catch (err) {
    console.error("[persistSignature] Fehler:", err);
    return { success: false, error: "Datenbankfehler beim Speichern" };
  }
}

// ─── Server Action: Unterschrift auf Gerät erfassen ──────────

export async function recordSignature(
  payload: SignaturePayload,
  requestMeta?: { ip?: string; userAgent?: string }
): Promise<SignatureResult> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { success: false, error: "Nicht authentifiziert" };
  }

  const parsed = SignaturePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((e) => e.message).join(", ");
    return { success: false, error: `Validierungsfehler: ${errors}` };
  }

  const data = parsed.data;

  const attendance = await db.orm.public.DailyAttendance
    .where({ id: data.attendanceId })
    .include("event", (e) => e.select("isLocked", "clubId"))
    .include("signature", (s) => s.select("id"))
    .first();

  if (
    !attendance ||
    !attendance.event ||
    attendance.event.clubId !== session.user.clubId ||
    attendance.eventId !== data.eventId ||
    attendance.participantId !== data.participantId
  ) {
    return { success: false, error: "Anwesenheitseintrag nicht gefunden" };
  }
  if (attendance.event.isLocked) {
    return { success: false, error: "Diese Maßnahme ist bereits gesperrt" };
  }
  if (attendance.signature) {
    return { success: false, error: "Unterschrift bereits vorhanden" };
  }

  return persistSignature({
    attendanceId: data.attendanceId,
    eventId: data.eventId,
    participantId: data.participantId,
    eventDate: data.eventDate,
    strokes: data.strokes,
    deviceHint: data.deviceHint,
    imageDataUrl: data.imageDataUrl,
    requestMeta,
  });
}

// ─── E-Mail-Unterschriften-Links (Einmal-Token) ──────────────

export interface SendLinkResult {
  success?: boolean;
  sent?: boolean;
  error?: string;
  info?: string;
  signUrl?: string;
  email?: string;
  participantName?: string;
}

async function createTokenAndSendForPerson(opts: {
  eventId: string;
  clubId: string;
  userId: string;
  clubName: string;
  eventTitle: string;
  dateRange: string;
  isLocked: boolean;
  participantId: string;
  origin: string;
}): Promise<SendLinkResult> {
  if (opts.isLocked) {
    return { error: "Maßnahme ist bereits eingereicht und gesperrt." };
  }

  const entries = await db.orm.public.DailyAttendance
    .where({ eventId: opts.eventId, participantId: opts.participantId })
    .include("participant", (p) => p.select("id", "firstName", "lastName", "email"))
    .include("signature", (s) => s.select("id"))
    .orderBy((a) => a.createdAt.asc())
    .all();

  if (entries.length === 0 || !entries[0]?.participant) {
    return { error: "Person ist in dieser Maßnahme nicht eingetragen." };
  }
  if (entries.some((e) => e.signature !== null)) {
    return { error: "Person hat bereits unterschrieben." };
  }

  const person = entries[0].participant;
  const participantName = `${person.firstName} ${person.lastName}`;
  if (!person.email) {
    return {
      error: `Für ${participantName} ist keine E-Mail-Adresse in den Stammdaten hinterlegt.`,
      participantName,
    };
  }

  const attendanceId = entries[0].id;
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = sha256Hex(rawToken);
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await db.orm.public.VerificationToken
    .where({ identifier: `sign:${attendanceId}` })
    .deleteAll();

  await db.orm.public.VerificationToken.create({
    identifier: `sign:${attendanceId}`,
    token: tokenHash,
    expires,
  });

  const signUrl = `${opts.origin}/sign/${rawToken}`;
  let mailRes: { sent: boolean; info: string };
  try {
    mailRes = await sendSignatureLinkMail({
      to: person.email,
      participantName,
      eventTitle: opts.eventTitle,
      clubName: opts.clubName,
      dateRange: opts.dateRange,
      signUrl,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: `E-Mail an ${person.email} konnte nicht versendet werden (${msg}).`,
      signUrl,
      email: person.email,
      participantName,
    };
  }

  await writeAudit({
    clubId: opts.clubId,
    userId: opts.userId,
    action: "SIGNATURE_LINK_SENT",
    entity: "DailyAttendance",
    entityId: attendanceId,
    details: `an ${person.email}; ${mailRes.info}`,
  });

  return {
    success: true,
    sent: mailRes.sent,
    info: mailRes.info,
    signUrl,
    email: person.email,
    participantName,
  };
}

export async function sendSignatureLink(
  eventId: string,
  participantId: string
): Promise<SendLinkResult> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };

  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session.user.clubId })
    .include("club", (c) => c.select("name"))
    .first();
  if (!ev) return { error: "Maßnahme nicht gefunden." };

  const origin = await resolveOrigin();
  const dateRange = `${formatDateDe(ev.startDate)} – ${formatDateDe(ev.endDate)}`;
  return createTokenAndSendForPerson({
    eventId,
    clubId: session.user.clubId,
    userId: session.user.id,
    clubName: ev.club?.name ?? session.user.clubName,
    eventTitle: ev.title,
    dateRange,
    isLocked: ev.isLocked,
    participantId,
    origin,
  });
}

export interface BulkLinkResult {
  error?: string;
  sentCount: number;
  skippedNoEmail: number;
  links: Array<{ participantId: string; participantName: string; email: string; signUrl: string; sent: boolean }>;
}

export async function sendAllSignatureLinks(eventId: string): Promise<BulkLinkResult> {
  const empty: BulkLinkResult = { sentCount: 0, skippedNoEmail: 0, links: [] };
  const session = await auth();
  if (!session?.user?.clubId) return { ...empty, error: "Nicht authentifiziert." };

  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session.user.clubId })
    .include("club", (c) => c.select("name"))
    .first();
  if (!ev) return { ...empty, error: "Maßnahme nicht gefunden." };
  if (ev.isLocked) return { ...empty, error: "Maßnahme ist bereits eingereicht und gesperrt." };

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .include("participant", (p) => p.select("id", "firstName", "lastName", "email"))
    .include("signature", (s) => s.select("id"))
    .all();

  const byPerson = new Map<string, { signed: boolean; hasEmail: boolean }>();
  for (const a of attendances) {
    if (!a.participant) continue;
    const prev = byPerson.get(a.participant.id) ?? {
      signed: false,
      hasEmail: Boolean(a.participant.email),
    };
    if (a.signature) prev.signed = true;
    byPerson.set(a.participant.id, prev);
  }

  const origin = await resolveOrigin();
  const dateRange = `${formatDateDe(ev.startDate)} – ${formatDateDe(ev.endDate)}`;
  const links: BulkLinkResult["links"] = [];
  let skippedNoEmail = 0;
  let firstError: string | undefined;

  for (const [participantId, info] of byPerson.entries()) {
    if (info.signed) continue;
    if (!info.hasEmail) {
      skippedNoEmail++;
      continue;
    }
    const res = await createTokenAndSendForPerson({
      eventId,
      clubId: session.user.clubId,
      userId: session.user.id,
      clubName: ev.club?.name ?? session.user.clubName,
      eventTitle: ev.title,
      dateRange,
      isLocked: ev.isLocked,
      participantId,
      origin,
    });
    if (res.error && !firstError) {
      firstError = res.error;
    }
    if (res.success && res.signUrl && res.email && res.participantName) {
      links.push({
        participantId,
        participantName: res.participantName,
        email: res.email,
        signUrl: res.signUrl,
        sent: Boolean(res.sent),
      });
    }
  }

  return {
    error: links.length === 0 ? firstError : undefined,
    sentCount: links.length,
    skippedNoEmail,
    links,
  };
}

export async function recordSignatureByToken(
  rawToken: string,
  payload: z.infer<typeof SignatureCoreSchema>
): Promise<SignatureResult> {
  if (!rawToken || rawToken.length < 16) {
    return { success: false, error: "Ungültiger Unterschriften-Link." };
  }

  const parsed = SignatureCoreSchema.safeParse(payload);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((e) => e.message).join(", ");
    return { success: false, error: `Validierungsfehler: ${errors}` };
  }

  const tokenHash = sha256Hex(rawToken);
  const record = await db.orm.public.VerificationToken
    .where({ token: tokenHash })
    .first();

  if (!record || !record.identifier.startsWith("sign:")) {
    return {
      success: false,
      error: "Dieser Unterschriften-Link wurde bereits verwendet oder ist ungültig.",
    };
  }
  if (new Date(String(record.expires)) < new Date()) {
    await db.orm.public.VerificationToken.where({ token: tokenHash }).deleteAll();
    return { success: false, error: "Dieser Unterschriften-Link ist abgelaufen." };
  }

  const attendanceId = record.identifier.slice(5);
  const attendance = await db.orm.public.DailyAttendance
    .where({ id: attendanceId })
    .include("event", (e) => e.select("id", "isLocked"))
    .include("signature", (s) => s.select("id"))
    .first();

  if (!attendance || !attendance.event) {
    return { success: false, error: "Eintrag nicht mehr vorhanden." };
  }
  if (attendance.event.isLocked) {
    return { success: false, error: "Diese Maßnahme wurde bereits abgeschlossen." };
  }
  if (attendance.signature) {
    await db.orm.public.VerificationToken.where({ token: tokenHash }).deleteAll();
    return { success: false, error: "Unterschrift wurde bereits erfasst." };
  }

  const h = await headers().catch(() => null);
  const ip = h?.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
  const userAgent = h?.get("user-agent") ?? undefined;

  return persistSignature({
    attendanceId: attendance.id,
    eventId: attendance.eventId,
    participantId: attendance.participantId,
    eventDate: toIsoDate(attendance.date),
    strokes: parsed.data.strokes,
    deviceHint: parsed.data.deviceHint,
    imageDataUrl: parsed.data.imageDataUrl,
    requestMeta: { ip, userAgent },
    deleteTokenHash: tokenHash,
  });
}

// ─── Integrity-Check für Certificate of Integrity ────────────

export async function verifyEventIntegrity(
  eventId: string,
  clubId?: string
): Promise<{ valid: boolean; details: IntegrityDetail[] }> {
  if (clubId) {
    const ev = await db.orm.public.Event.where({ id: eventId, clubId }).select("id").first();
    if (!ev) return { valid: false, details: [] };
  } else {
    const session = await auth();
    const ev = session?.user?.clubId
      ? await db.orm.public.Event
          .where({ id: eventId, clubId: session.user.clubId })
          .select("id")
          .first()
      : null;
    if (!ev) return { valid: false, details: [] };
  }

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .select("id", "participantId", "date", "eventId")
    .include("signature", (s) =>
      s.select("signatureHash", "strokeDataHash", "signedAt", "createdAt")
    )
    .all();

  const signedEntries = attendances
    .filter((a) => a.signature !== null)
    .sort((a, b) =>
      toIsoString(a.signature!.createdAt).localeCompare(
        toIsoString(b.signature!.createdAt)
      )
    );

  const details: IntegrityDetail[] = [];
  let previousHash: string | null = null;

  for (const entry of signedEntries) {
    const sig = entry.signature!;
    const signedAtIso = toIsoString(sig.signedAt);
    const eventDateStr = toIsoString(entry.date).split("T")[0]!;

    const isValid = verifySignatureHash(sig.signatureHash, {
      eventId: entry.eventId,
      participantId: entry.participantId,
      eventDate: eventDateStr,
      ntpTimestamp: signedAtIso,
      strokeDataHash: sig.strokeDataHash,
      previousHash,
    });

    details.push({
      attendanceId: entry.id,
      hashPreview: sig.signatureHash.substring(0, 8).toUpperCase(),
      signedAt: signedAtIso,
      isValid,
    });

    previousHash = sig.signatureHash;
  }

  return { valid: details.every((d) => d.isValid), details };
}
