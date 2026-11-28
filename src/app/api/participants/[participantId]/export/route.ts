// src/app/api/participants/[participantId]/export/route.ts
// DSGVO Art. 15 / 20: Auskunft & Datenübertragbarkeit (maschinenlesbares JSON)

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

export async function GET(_req: Request, ctx: { params: Promise<{ participantId: string }> }) {
  const session = await auth();
  if (!session?.user?.clubId) return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
  const { participantId } = await ctx.params;

  const p = await db.orm.public.Participant
    .where({ id: participantId, clubId: session.user.clubId })
    .include("consent", (c) => c.select("status", "guardianName", "consentDate", "revokedAt"))
    .include("licenses", (l) => l.select("type", "licenseNumber", "issuedAt", "expiresAt", "isActive"))
    .first();
  if (!p) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const attendances = await db.orm.public.DailyAttendance
    .where({ participantId })
    .include("event", (e) => e.select("title", "fundingBody", "startDate", "endDate", "submittedAt"))
    .include("signature", (s) => s.select("signedAt", "signatureHash"))
    .all();

  const payload = {
    exportiertAm: new Date().toISOString(),
    verantwortlicher: session.user.clubName,
    zweck: "Beantragung öffentlicher Zuschüsse für Maßnahmen der Jugendarbeit (Art. 6 Abs. 1 lit. b, c DSGVO)",
    person: {
      vorname: p.firstName,
      nachname: p.lastName,
      geburtsdatum: p.dateOfBirth,
      strasse: p.street,
      plz: p.zip,
      ort: p.city,
      telefon: p.phone,
      email: p.email,
      erfasstAm: p.createdAt,
    },
    einwilligung: p.consent,
    qualifikationen: p.licenses,
    teilnahmen: attendances.map((a) => ({
      massnahme: a.event?.title,
      foerdertraeger: a.event?.fundingBody,
      datum: a.date,
      rolle: a.participantType === "SUPERVISOR" ? "Betreuer/in" : "Teilnehmer/in",
      unterschrieben: a.signature ? a.signature.signedAt : null,
      unterschriftHash: a.signature?.signatureHash ?? null,
      antragEingereicht: a.event?.submittedAt ?? null,
    })),
    hinweis:
      "Unterschriftsbilder werden verschlüsselt gespeichert und ausschließlich für den Förderantrag verwendet.",
  };

  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "DATA_EXPORT",
    entity: "Participant",
    entityId: participantId,
  });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="Datenauskunft_${p.lastName}_${p.firstName}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
