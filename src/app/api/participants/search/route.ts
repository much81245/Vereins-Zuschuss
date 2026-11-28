// src/app/api/participants/search/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.clubId) {
    return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();

  if (query.length < 1) {
    return NextResponse.json({ results: [] });
  }

  const participants = await db.orm.public.Participant
    .where((p) => p.clubId.eq(session.user.clubId))
    .where((p) => p.fullNameSearch.ilike(`%${query}%`))
    .include("consent", (c) => c.select("status"))
    .include("licenses", (l) => l.select("type", "isActive", "expiresAt"))
    .orderBy((p) => p.lastName.asc())
    .limit(15)
    .all();

  return NextResponse.json({
    results: participants.map((p) => ({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      dateOfBirth: p.dateOfBirth,
      street: p.street,
      zip: p.zip,
      city: p.city,
      municipalityType: p.municipalityType,
      consentStatus: p.consent?.status ?? null,
      hasValidLicense: p.licenses.some(
        (l) =>
          l.isActive &&
          (!l.expiresAt || new Date(String(l.expiresAt)) >= new Date())
      ),
    })),
  });
}
