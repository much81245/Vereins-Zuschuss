// src/lib/validators/eventSchema.ts
import { z } from "zod";

export const eventSchema = z.object({
  title:         z.string().min(1, "Bezeichnung erforderlich").max(200),
  description:   z.string().max(2000).optional(),
  eventType:     z.enum(["DAY_CAMP", "OVERNIGHT_CAMP"]),
  fundingBody:   z.enum(["MSJ", "BSJ", "KJR"]),
  startDate:     z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate:       z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationHours: z.number().min(2).optional(),  // min. 2h für Tagesmaßnahme
  overnightCount: z.number().int().min(1).max(21).optional(),
  location:      z.string().max(200).optional(),
}).refine(
  (d) => new Date(d.endDate) >= new Date(d.startDate),
  { message: "Enddatum muss nach dem Startdatum liegen", path: ["endDate"] }
);

export type EventInput = z.infer<typeof eventSchema>;
