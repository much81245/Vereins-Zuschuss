// src/lib/events/eventData.ts
// Gemeinsamer Loader für Maßnahmen: Personen, Unterschriften, Zuschuss & Antrags-Check.

import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { getProgram } from "@/lib/subsidy/programs";
import {
  evaluateCompliance,
  type CompliancePerson,
  type ComplianceResult,
} from "@/lib/subsidy/compliance";

export function toIsoDate(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  return s.split("T")[0] ?? s;
}

export function formatDateDe(val: unknown): string {
  const iso = toIsoDate(val);
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

export function eventDays(startIso: string, endIso: string): string[] {
  const days: string[] = [];
  const d = new Date(`${startIso}T12:00:00Z`);
  const end = new Date(`${endIso}T12:00:00Z`);
  while (d <= end && days.length < 60) {
    days.push(d.toISOString().split("T")[0]!);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

const LICENSE_FOR_RATIO = new Set(["JULEICA", "UEBUNGSLEITER_C", "TRAINER_B", "TRAINER_C"]);

export interface EventPerson extends CompliancePerson {
  firstName: string;
  lastName: string;
  email: string | null;
  firstAttendanceId: string;
  firstDate: string;
  totalSubsidyRate: number;
  juleicaNumber: string | null;
  /** erste vorhandene verschlüsselte Unterschrift (für PDF) */
  signatureCipher: string | null;
  signatureHashPreview: string | null;
  signedAt: string | null;
}

export async function loadEventBundle(eventId: string, clubId: string) {
  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId })
    .include("club", (c) => c.select("id", "name", "street", "zip", "city", "email"))
    .include("manager", (m) => m.select("id", "name"))
    .first();
  if (!ev) return null;

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .include("participant", (p) =>
      p
        .select("id", "firstName", "lastName", "dateOfBirth", "street", "zip", "city", "email")
        .include("licenses", (l) => l.select("type", "licenseNumber", "isActive", "expiresAt"))
        .include("consent", (c) => c.select("status"))
    )
    .include("signature", (s) =>
      s.select("signatureHash", "signedAt", "imageCipher", "createdAt")
    )
    .orderBy((a) => a.createdAt.asc())
    .all();

  const startIso = toIsoDate(ev.startDate);
  const endIso = toIsoDate(ev.endDate);
  const start = new Date(`${startIso}T00:00:00Z`);
  const now = new Date();

  const people = new Map<string, EventPerson>();
  for (const a of attendances) {
    const p = a.participant;
    if (!p) continue;
    const key = `${p.id}|${a.participantType}`;
    let person = people.get(key);
    if (!person) {
      const validLicenses = p.licenses.filter(
        (l) => l.isActive && (!l.expiresAt || new Date(String(l.expiresAt)) >= now)
      );
      const juleica = validLicenses.find((l) => l.type === "JULEICA");
      person = {
        participantId: p.id,
        firstName: p.firstName,
        lastName: p.lastName,
        email: p.email ?? null,
        firstAttendanceId: a.id,
        firstDate: toIsoDate(a.date),
        totalSubsidyRate: 0,
        name: `${p.firstName} ${p.lastName}`,
        role: a.participantType as "PARTICIPANT" | "SUPERVISOR",
        age: ageAt(new Date(`${toIsoDate(p.dateOfBirth)}T00:00:00Z`), start),
        zip: p.zip,
        street: p.street,
        city: p.city,
        consentGranted: p.consent?.status === "GRANTED",
        hasAcceptedLicense: validLicenses.some((l) => LICENSE_FOR_RATIO.has(l.type)),
        juleicaNumber: juleica?.licenseNumber ?? null,
        entries: 0,
        signedEntries: 0,
        signatureCipher: null,
        signatureHashPreview: null,
        signedAt: null,
      };
      people.set(key, person);
    }
    person.entries += 1;
    if (a.subsidyEligible) {
      person.totalSubsidyRate += Number(a.subsidyRate);
    }
    if (a.signature) {
      person.signedEntries += 1;
      if (!person.signatureCipher && a.signature.imageCipher) {
        person.signatureCipher = a.signature.imageCipher;
      }
      if (!person.signatureHashPreview) {
        person.signatureHashPreview = a.signature.signatureHash.substring(0, 8).toUpperCase();
        person.signedAt =
          a.signature.signedAt instanceof Date
            ? a.signature.signedAt.toISOString()
            : String(a.signature.signedAt);
      }
    }
  }

  const peopleList = Array.from(people.values());
  const compliance: ComplianceResult = evaluateCompliance({
    fundingBody: ev.fundingBody,
    eventType: ev.eventType as "DAY_CAMP" | "OVERNIGHT_CAMP",
    durationHours: ev.durationHours,
    overnightCount: ev.overnightCount,
    endDate: endIso,
    submissionDeadline: ev.submissionDeadline ? toIsoDate(ev.submissionDeadline) : null,
    people: peopleList,
  });

  // Zuschuss: erwartet (alle förderfähigen Einträge) vs. gesichert (unterschrieben & förderfähig)
  const program = getProgram(ev.fundingBody);
  const eligibleSet = new Set(compliance.eligibleParticipantIds);
  let expected = 0;
  let secured = 0;
  if (ev.eventType === "DAY_CAMP") {
    for (const a of attendances) {
      if (a.participantType !== "PARTICIPANT" || !a.subsidyEligible) continue;
      expected += Number(a.subsidyRate);
      // Bei zusammengefassten mehrtägigen Events genügt eine Unterschrift pro Person
      if (eligibleSet.has(a.participantId)) secured += Number(a.subsidyRate);
    }
  } else {
    const nights = Math.min(ev.overnightCount ?? 0, program.limits.maxOvernights);
    const ageEligible = peopleList.filter(
      (p) => p.role === "PARTICIPANT" && p.age >= program.limits.minAge && p.age < program.limits.maxAge
    );
    expected = ageEligible.length * nights * program.rates.overnight;
    secured = eligibleSet.size * nights * program.rates.overnight;
  }

  return {
    event: ev,
    attendances,
    people: peopleList,
    compliance,
    program,
    startIso,
    endIso,
    days: eventDays(startIso, endIso),
    subsidy: {
      expected: Math.round(expected * 100) / 100,
      secured: Math.round(secured * 100) / 100,
    },
  };
}

export type EventBundle = NonNullable<Awaited<ReturnType<typeof loadEventBundle>>>;
