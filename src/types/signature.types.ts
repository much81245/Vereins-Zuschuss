// src/types/signature.types.ts

/** Ein einzelner Strichpunkt vom Touch/Mouse-Event */
export interface StrokePoint {
  x: number;
  y: number;
  /** Touch-API Druckwert 0–1 */
  pressure: number;
  /** performance.now() in Millisekunden */
  timestamp: number;
}

/** Ein vollständiger Strich (Pen-Down bis Pen-Up) */
export interface Stroke {
  points: StrokePoint[];
  /** Dauer des Strichs in ms */
  duration: number;
  /** Mittlere Geschwindigkeit in px/ms */
  avgSpeed: number;
}

/** Payload, der vom Client an die Server Action gesendet wird */
export interface SignaturePayload {
  attendanceId: string;
  eventId: string;
  participantId: string;
  /** ISO-Datum: "YYYY-MM-DD" */
  eventDate: string;
  strokes: Stroke[];
  /** Client-seitiger Zeitstempel (ms) – nur für Drift-Prüfung */
  clientTimestamp: number;
  deviceHint?: string;
  /** PNG der Unterschrift (data:image/png;base64,…) – wird verschlüsselt gespeichert */
  imageDataUrl?: string;
}

/** Ergebnis der recordSignature Server Action */
export interface SignatureResult {
  success: boolean;
  /** Erste 8 Zeichen des Hash für UI-Bestätigung */
  hashPreview?: string;
  signedAt?: string;
  error?: string;
}

/** Detail-Eintrag für das Certificate of Integrity */
export interface IntegrityDetail {
  attendanceId: string;
  hashPreview: string;
  signedAt: string;
  isValid: boolean;
}
