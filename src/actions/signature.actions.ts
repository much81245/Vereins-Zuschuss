// src/actions/signature.actions.ts
"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { encryptField, isValidSignaturePng, sha256Hex } from "@/lib/crypto/fieldEncryption";
import { computeSignatureHash, verifySignatureHash } from "@/lib/crypto/signatureHash";
import type { SignaturePayload, SignatureResult, IntegrityDetail } from "@/types/signature.types";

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

const SignaturePayloadSchema = z.object({
  attendanceId: z.string().min(1).max(40),
  eventId: z.string().min(1).max(40),
  participantId: z.string().min(1).max(40),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  strokes: z
    .array(StrokeSchema)
    .min(1, "Mindestens 1 Strich erforderlich")
    .max(500, "Zu viele Striche – bitte erneut unterschreiben"),
  clientTimestamp: z.number().positive(),
  deviceHint: z.string().max(100).optional(),
  imageDataUrl: z.string().max(400_000).optional(),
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

// ─── Server Action: Unterschrift erfassen ────────────────────

export async function recordSignature(
  payload: SignaturePayload,
  requestMeta?: { ip?: string; userAgent?: string }
): Promise<SignatureResult> {
  // 0. Nur angemeldete Vereinsmitglieder dürfen Unterschriften erfassen
  const session = await auth();
  if (!session?.user?.clubId) {
    return { success: false, error: "Nicht authentifiziert" };
  }

  // 1. Payload validieren
  const parsed = SignaturePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((e) => e.message).join(", ");
    return { success: false, error: `Validierungsfehler: ${errors}` };
  }

  const data = parsed.data;

  // 2. Anwesenheitseintrag laden & prüfen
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

  // 3. Komplexitätsprüfung
  const totalPoints = data.strokes.reduce((sum, s) => sum + s.points.length, 0);
  if (totalPoints < 10) {
    return {
      success: false,
      error: "Unterschrift zu einfach – bitte vollständig unterschreiben",
    };
  }

  // 4. NTP-Zeitstempel vom Server (nicht vom Client!)
  const now = new Date();
  const ntpTimestamp = now.toISOString();

  // 5. Letzten Hash für Chain ermitteln (innerhalb des Events)
  const eventAttendances = await db.orm.public.DailyAttendance
    .where({ eventId: data.eventId })
    .include("signature", (s) => s.select("signatureHash", "createdAt"))
    .all();

  const existingSignatures = eventAttendances
    .map((a) => a.signature)
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => toIsoString(b.createdAt).localeCompare(toIsoString(a.createdAt)));

  const lastSignature = existingSignatures[0] ?? null;

  // 6. Hash berechnen
  const { signatureHash, strokeDataHash } = computeSignatureHash({
    eventId: data.eventId,
    participantId: data.participantId,
    eventDate: data.eventDate,
    ntpTimestamp,
    strokeData: data.strokes,
    previousHash: lastSignature?.signatureHash ?? null,
  });

  // 7. Statistiken für Audit-Log
  const strokeCount = data.strokes.length;
  const avgStrokeSpeed =
    data.strokes.reduce((sum, s) => sum + s.avgSpeed, 0) / strokeCount;

  // 8. PII hashen (DSGVO)
  const ipHash = requestMeta?.ip ? hashPII(requestMeta.ip) : undefined;
  const uaHash = requestMeta?.userAgent ? hashPII(requestMeta.userAgent) : undefined;

  // 8b. Unterschriftsbild verschlüsseln (AES-256-GCM) – nur für den Förderantrag
  const imageOk = isValidSignaturePng(data.imageDataUrl);
  const imageCipher = imageOk ? encryptField(data.imageDataUrl!) : null;
  const imageHash = imageOk ? sha256Hex(data.imageDataUrl!) : null;

  // 9. Transaktion: SignatureRecord erstellen + Attendance updaten
  try {
    await db.transaction(async (tx) => {
      await tx.orm.public.SignatureRecord.create({
        attendanceId: data.attendanceId,
        signatureHash,
        strokeDataHash,
        signedAt: now,
        strokeCount,
        avgStrokeSpeed,
        deviceHint: data.deviceHint ?? null,
        ipHash: ipHash ?? null,
        uaHash: uaHash ?? null,
        previousHash: lastSignature?.signatureHash ?? null,
        imageCipher,
        imageHash,
      });

      await tx.orm.public.DailyAttendance
        .where({ id: data.attendanceId })
        .update({ isPresent: true });
    });

    revalidatePath(`/events/${data.eventId}`);
    revalidatePath(`/events/${data.eventId}/attendance/${data.eventDate}`);

    return {
      success: true,
      hashPreview: signatureHash.substring(0, 8).toUpperCase(),
      signedAt: ntpTimestamp,
    };
  } catch (err) {
    console.error("[recordSignature] Fehler:", err);
    return { success: false, error: "Datenbankfehler beim Speichern" };
  }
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
