// src/lib/crypto/signatureHash.ts
// SHA-256 Hash-Logik für fälschungssichere Unterschriften (MSJ-Konform)
// WICHTIG: Vektordaten werden NICHT persistiert – nur deren Hash!

import { createHash, timingSafeEqual } from "crypto";
import type { Stroke, StrokePoint } from "@/types/signature.types";

interface HashInput {
  eventId: string;
  participantId: string;
  /** "YYYY-MM-DD" */
  eventDate: string;
  /** ISO 8601 UTC – kommt vom Server-NTP, nicht vom Client */
  ntpTimestamp: string;
  strokeData: Stroke[];
  /** Hash des vorherigen Eintrags für Hash-Chaining (null = erster Eintrag) */
  previousHash: string | null;
}

/**
 * Normalisiert Stroke-Daten zu einem deterministischen String.
 * Floats werden auf 3 Dezimalstellen gerundet (Plattformunabhängigkeit).
 */
function serializeStrokes(strokes: Stroke[]): string {
  return JSON.stringify(
    strokes.map((s) => ({
      pts: s.points.map((p: StrokePoint) => ({
        x: Math.round(p.x * 1000) / 1000,
        y: Math.round(p.y * 1000) / 1000,
        p: Math.round(p.pressure * 1000) / 1000,
        t: Math.round(p.timestamp),
      })),
      dur: Math.round(s.duration),
      spd: Math.round(s.avgSpeed * 1000) / 1000,
    }))
  );
}

/** SHA-256 der Stroke-Vektordaten (separat gespeichert für Komplexitätsprüfung) */
export function computeStrokeDataHash(strokes: Stroke[]): string {
  return createHash("sha256").update(serializeStrokes(strokes)).digest("hex");
}

/**
 * Berechnet den finalen Signatur-Hash.
 *
 * Format: SHA-256("MSJ-SIG-V1" | eventId | participantId | eventDate | ntpTimestamp | strokeDataHash | previousHash)
 *
 * Alle Felder werden mit "|" getrennt – deterministisch, kein JSON-Overhead.
 */
export function computeSignatureHash(input: HashInput): {
  signatureHash: string;
  strokeDataHash: string;
  canonicalString: string;
} {
  const strokeDataHash = computeStrokeDataHash(input.strokeData);

  const canonicalString = [
    "MSJ-SIG-V1",
    input.eventId,
    input.participantId,
    input.eventDate,
    input.ntpTimestamp,
    strokeDataHash,
    input.previousHash ?? "GENESIS",
  ].join("|");

  const signatureHash = createHash("sha256")
    .update(canonicalString, "utf8")
    .digest("hex");

  return { signatureHash, strokeDataHash, canonicalString };
}

/**
 * Verifiziert einen gespeicherten Hash (für Certificate of Integrity).
 * Verwendet timing-safe Vergleich (kein Timing-Attack möglich).
 */
export function verifySignatureHash(
  storedHash: string,
  input: Omit<HashInput, "strokeData"> & { strokeDataHash: string }
): boolean {
  const canonicalString = [
    "MSJ-SIG-V1",
    input.eventId,
    input.participantId,
    input.eventDate,
    input.ntpTimestamp,
    input.strokeDataHash,
    input.previousHash ?? "GENESIS",
  ].join("|");

  const recomputed = createHash("sha256")
    .update(canonicalString, "utf8")
    .digest("hex");

  const a = Buffer.from(storedHash.padEnd(64, "0"), "hex");
  const b = Buffer.from(recomputed.padEnd(64, "0"), "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
