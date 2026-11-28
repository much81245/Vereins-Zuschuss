// src/lib/events/eventData.ts
// Gemeinsamer Loader für Maßnahmen: Personen, Unterschriften, Zuschuss & Antrags-Check.

import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { getProgram } from "@/lib/subsidy/programs";
import {
  evaluateCompliance,
  residenceMatches,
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
  ageEligible: boolean;
  residenceOk: boolean;
  juleicaNumber: string | null;
  /** erste vorhandene verschlüsselte Unterschrift (für PDF) */
  signatureCipher: string | null;
  signatureHashPreview: string | null;
  signedAt: string | null;
}

interface RawAttendanceRow {
  eventId?: string;
  id: string;
  participantId: string;
  date: unknown;
  participantType: string;
  subsidyRate: unknown;
  subsidyEligible: boolean;
  participant: {
    id: string;
    firstName: string;
    lastName: string;
    dateOfBirth: unknown;
    street: string;
    zip: string;
    city: string;
    email?: string | null;
    licenses: Array<{ type: string; licenseNumber?: string | null; isActive: boolean; expiresAt: unknown }>;
    consent?: { status: string } | null;
  } | null;
  signature?: {
    id?: string;
    signatureHash?: string;
    signedAt?: unknown;
    imageCipher?: string | null;
  } | null;
}

interface EventCoreFields {
  id: string;
  fundingBody: string;
  eventType: string;
  startDate: unknown;
  endDate: unknown;
  durationHours: number | null;
  overnightCount: number | null;
  submissionDeadline: unknown;
}

function summarizeAttendances(ev: EventCoreFields, attendances: RawAttendanceRow[]) {
  const startIso = toIsoDate(ev.startDate);
  const endIso = toIsoDate(ev.endDate);
  const start = new Date(`${startIso}T00:00:00Z`);
  const now = new Date();

  const people = new Map<string, EventPerson>();
  const program = getProgram(ev.fundingBody);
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
      const age = ageAt(new Date(`${toIsoDate(p.dateOfBirth)}T00:00:00Z`), start);
      const role = a.participantType as "PARTICIPANT" | "SUPERVISOR";
      person = {
        participantId: p.id,
        firstName: p.firstName,
        lastName: p.lastName,
        email: p.email ?? null,
        firstAttendanceId: a.id,
        firstDate: toIsoDate(a.date),
        totalSubsidyRate: 0,
        ageEligible: age >= program.limits.minAge && age < program.limits.maxAge,
        residenceOk: role === "SUPERVISOR" || residenceMatches(program, p.zip),
        name: `${p.firstName} ${p.lastName}`,
        role,
        age,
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
      if (!person.signatureHashPreview && a.signature.signatureHash) {
        person.signatureHashPreview = a.signature.signatureHash.substring(0, 8).toUpperCase();
        person.signedAt =
          a.signature.signedAt instanceof Date
            ? a.signature.signedAt.toISOString()
            : String(a.signature.signedAt ?? "");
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

  // Zuschuss: erwartet (bei vollständigen Unterschriften) vs. gesichert (tatsächlich förderfähig & unterschrieben)
  // Ist die Maßnahme strukturell nicht förderfähig (z. B. < 5 TN, fehlende Betreuung, 1:15 bei Übernachtung verletzt,
  // Mindestdauer < 2 Std., Frist abgelaufen), beträgt der Anspruch für die gesamte Maßnahme 0,00 €.
  const eligibleSet = new Set(compliance.eligibleParticipantIds);
  const signedAgeEligibleCount = peopleList.filter(
    (p) =>
      p.role === "PARTICIPANT" &&
      p.age >= program.limits.minAge &&
      p.age < program.limits.maxAge &&
      p.signedEntries > 0
  ).length;
  const signedLicensedCount = peopleList.filter(
    (p) => p.role === "SUPERVISOR" && p.hasAcceptedLicense && p.signedEntries > 0
  ).length;
  const requiredSignedSupervisors =
    ev.eventType === "OVERNIGHT_CAMP"
      ? Math.ceil(signedAgeEligibleCount / program.limits.participantsPerSupervisor)
      : 1;
  const securedEligible =
    compliance.eventEligible &&
    signedAgeEligibleCount >= program.limits.minParticipants &&
    signedLicensedCount >= Math.max(1, requiredSignedSupervisors);

  let expected = 0;
  let secured = 0;
  if (compliance.eventEligible) {
    if (ev.eventType === "DAY_CAMP") {
      for (const a of attendances) {
        if (a.participantType !== "PARTICIPANT" || !a.subsidyEligible) continue;
        expected += Number(a.subsidyRate);
        if (securedEligible && eligibleSet.has(a.participantId)) secured += Number(a.subsidyRate);
      }
    } else {
      const nights = Math.min(ev.overnightCount ?? 0, program.limits.maxOvernights);
      const ageEligible = peopleList.filter(
        (p) => p.role === "PARTICIPANT" && p.age >= program.limits.minAge && p.age < program.limits.maxAge
      );
      expected = ageEligible.length * nights * program.rates.overnight;
      secured = securedEligible ? eligibleSet.size * nights * program.rates.overnight : 0;
    }
  }

  const signedPeople = peopleList.filter((p) => p.signedEntries > 0).length;

  const firstIssue =
    compliance.checks.find((c) => c.status === "error" && c.id !== "signatures") ??
    compliance.checks.find((c) => c.status === "error") ??
    null;

  let issueHint: string | null = null;
  if (firstIssue) {
    if (firstIssue.id === "minParticipants") {
      const nElig = peopleList.filter(
        (p) => p.role === "PARTICIPANT" && p.ageEligible
      ).length;
      issueHint = `nur ${nElig}/${program.limits.minParticipants} TN`;
    } else if (firstIssue.id === "ratio") {
      issueHint = "Betreuung fehlt";
    } else if (firstIssue.id === "duration" || firstIssue.id === "overnights") {
      issueHint = firstIssue.id === "duration" ? "Dauer < 2 Std." : "0 Nächte";
    } else if (firstIssue.id === "deadline") {
      issueHint = "Frist abgelaufen";
    } else if (firstIssue.id === "masterdata") {
      issueHint = "Anschrift unvollständig";
    } else if (firstIssue.id === "signatures") {
      const openSig = peopleList.length - signedPeople;
      issueHint = `${openSig} Unterschrift(en) offen`;
    }
  }

  return {
    peopleList,
    compliance,
    program,
    startIso,
    endIso,
    signedPeople,
    totalPeople: peopleList.length,
    issueHint,
    subsidy: {
      expected: Math.round(expected * 100) / 100,
      secured: Math.round(secured * 100) / 100,
    },
  };
}

export interface EventSummaryMetrics {
  signedPeople: number;
  totalPeople: number;
  secured: number;
  expected: number;
  eventEligible: boolean;
  readyToSubmit: boolean;
  issueHint: string | null;
}

export async function loadEventsMetrics(
  events: EventCoreFields[]
): Promise<Map<string, EventSummaryMetrics>> {
  const result = new Map<string, EventSummaryMetrics>();
  if (events.length === 0) return result;

  const ids = events.map((e) => e.id);
  const attendances = await db.orm.public.DailyAttendance
    .where((a) => a.eventId.in(ids))
    .select("id", "eventId", "participantId", "date", "participantType", "subsidyRate", "subsidyEligible")
    .include("participant", (p) =>
      p
        .select("id", "firstName", "lastName", "dateOfBirth", "street", "zip", "city")
        .include("licenses", (l) => l.select("type", "isActive", "expiresAt"))
        .include("consent", (c) => c.select("status"))
    )
    .include("signature", (s) => s.select("id"))
    .all();

  const byEvent = new Map<string, RawAttendanceRow[]>();
  for (const a of attendances) {
    const arr = byEvent.get(a.eventId) ?? [];
    arr.push(a);
    byEvent.set(a.eventId, arr);
  }

  for (const ev of events) {
    const summary = summarizeAttendances(ev, byEvent.get(ev.id) ?? []);
    result.set(ev.id, {
      signedPeople: summary.signedPeople,
      totalPeople: summary.totalPeople,
      secured: summary.subsidy.secured,
      expected: summary.subsidy.expected,
      eventEligible: summary.compliance.eventEligible,
      readyToSubmit: summary.compliance.readyToSubmit,
      issueHint: summary.issueHint,
    });
  }
  return result;
}

export function sortEventsByPriority<T extends { id: string; submittedAt: unknown }>(
  events: T[],
  metricsMap: Map<string, EventSummaryMetrics>
): T[] {
  const rank = (ev: T): number => {
    if (ev.submittedAt) return 3;
    const m = metricsMap.get(ev.id);
    if (!m || !m.eventEligible) return 0;
    if (!m.readyToSubmit) return 1;
    return 2;
  };
  return [...events].sort((a, b) => rank(a) - rank(b));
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

  const summary = summarizeAttendances(ev, attendances);

  return {
    event: ev,
    attendances,
    people: summary.peopleList,
    compliance: summary.compliance,
    program: summary.program,
    startIso: summary.startIso,
    endIso: summary.endIso,
    days: eventDays(summary.startIso, summary.endIso),
    subsidy: summary.subsidy,
  };
}

export type EventBundle = NonNullable<Awaited<ReturnType<typeof loadEventBundle>>>;
