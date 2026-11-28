// src/app/api/events/[eventId]/pdf/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { verifyEventIntegrity } from "@/actions/signature.actions";
import {
  generateMsjPdf,
  type PdfParticipantRow,
  type PdfSupervisorRow,
} from "@/lib/pdf/generateMsjPdf";

function formatDateDe(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  const iso = s.split("T")[0] ?? s;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

function calcAgeAtEvent(dobVal: unknown, startVal: unknown): number {
  const dob = new Date(`${String(dobVal).split("T")[0]}T00:00:00Z`);
  const start = new Date(`${String(startVal).split("T")[0]}T00:00:00Z`);
  let age = start.getUTCFullYear() - dob.getUTCFullYear();
  const m = start.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && start.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return Math.max(0, age);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const session = await auth();
  if (!session?.user?.clubId) {
    return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
  }

  const { eventId } = await context.params;
  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session.user.clubId })
    .include("club", (c) => c.select("name"))
    .first();

  if (!ev || !ev.club) {
    return NextResponse.json({ error: "Maßnahme nicht gefunden" }, { status: 404 });
  }

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .include("participant", (p) =>
      p
        .select("id", "firstName", "lastName", "dateOfBirth", "street", "zip", "city")
        .include("licenses", (l) => l.select("type", "licenseNumber", "isActive"))
    )
    .include("signature", (s) => s.select("signatureHash", "signedAt"))
    .orderBy((a) => a.createdAt.asc())
    .all();

  const supervisorMap = new Map<string, PdfSupervisorRow>();
  const participantMap = new Map<string, PdfParticipantRow>();

  for (const a of attendances) {
    if (!a.participant) continue;
    const p = a.participant;
    const fullName = `${p.firstName} ${p.lastName}`;
    const age = calcAgeAtEvent(p.dateOfBirth, ev.startDate);
    const sigText = a.signature
      ? `SIG:${a.signature.signatureHash.substring(0, 8).toUpperCase()}`
      : "—";

    if (a.participantType === "SUPERVISOR") {
      if (!supervisorMap.has(p.id)) {
        const juleica = p.licenses.find(
          (l) => l.isActive && l.type === "JULEICA"
        );
        supervisorMap.set(p.id, {
          name: fullName,
          juleicaNumber: juleica?.licenseNumber ?? "—",
          fullAddress: `${p.street}, ${p.zip} ${p.city}`,
          age,
          signatureText: sigText,
        });
      }
    } else {
      if (!participantMap.has(p.id)) {
        participantMap.set(p.id, {
          name: fullName,
          street: p.street,
          zip: p.zip,
          city: p.city,
          age,
          signatureText: sigText,
        });
      }
    }
  }

  const integrity = await verifyEventIntegrity(eventId);

  const pdfBytes = await generateMsjPdf({
    clubName: ev.club.name,
    eventTitle: ev.title,
    startDateDe: formatDateDe(ev.startDate),
    endDateDe: formatDateDe(ev.endDate),
    fundingBody: ev.fundingBody,
    calculatedTotalEur: Number(ev.calculatedTotal ?? 0).toFixed(2),
    supervisors: Array.from(supervisorMap.values()),
    participants: Array.from(participantMap.values()),
    integrityValid: integrity.valid,
    integrityDetails: integrity.details,
  });

  await db.orm.public.Event
    .where({ id: eventId })
    .update({ pdfExportedAt: new Date() });

  const safeTitle = ev.title.replace(/[^a-zA-Z0-9_-]/g, "_");

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="MSJ-Teilnahmeliste_${safeTitle}.pdf"`,
    },
  });
}
