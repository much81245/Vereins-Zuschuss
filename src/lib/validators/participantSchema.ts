// src/lib/validators/participantSchema.ts
import { z } from "zod";

export const participantSchema = z.object({
  firstName:   z.string().min(1, "Vorname erforderlich").max(100),
  lastName:    z.string().min(1, "Nachname erforderlich").max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ungültiges Datum"),
  street:      z.string().min(1, "Straße erforderlich").max(200),
  zip:         z.string().regex(/^\d{5}$/, "Ungültige PLZ (5 Ziffern)"),
  city:        z.string().min(1, "Ort erforderlich").max(100),
  phone:       z.string().max(30).optional(),
  email:       z.string().email("Ungültige E-Mail").optional().or(z.literal("")),
});

export type ParticipantInput = z.infer<typeof participantSchema>;
