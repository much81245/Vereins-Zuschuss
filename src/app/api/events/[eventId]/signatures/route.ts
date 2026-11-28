// src/app/api/events/[eventId]/signatures/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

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
    .select("id")
    .first();
  if (!ev) {
    return NextResponse.json({ error: "Maßnahme nicht gefunden" }, { status: 404 });
  }

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .select("participantId", "participantType")
    .include("signature", (s) => s.select("id"))
    .all();

  const signedKeys = Array.from(
    new Set(
      attendances
        .filter((a) => Boolean(a.signature))
        .map((a) => `${a.participantId}:${a.participantType}`)
    )
  ).sort();

  return NextResponse.json(
    { count: signedKeys.length, key: signedKeys.join("|") },
    { headers: { "Cache-Control": "no-store" } }
  );
}
