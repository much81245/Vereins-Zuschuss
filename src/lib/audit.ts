// src/lib/audit.ts
// DSGVO-Rechenschaftspflicht (Art. 5 Abs. 2): Protokoll relevanter Datenverarbeitungen.

import { db } from "@/lib/prisma";

export async function writeAudit(entry: {
  clubId: string;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: string | null;
}) {
  try {
    await db.orm.public.AuditLog.create({
      clubId: entry.clubId,
      userId: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      details: entry.details ?? null,
    });
  } catch (err) {
    // Audit darf den eigentlichen Vorgang nie blockieren
    console.error("[audit] Fehler:", err);
  }
}
