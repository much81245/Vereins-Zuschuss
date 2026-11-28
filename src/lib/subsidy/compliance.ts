// src/lib/subsidy/compliance.ts
// Antrags-Check: prüft eine Maßnahme gegen das Regelwerk des Förderprogramms,
// bevor der Antrag unterschrieben und eingereicht wird.

import { getProgram, isBavarianZip, type FundingProgram } from "@/lib/subsidy/programs";
import { detectMunicipalityType } from "@/lib/subsidy/municipalityDetector";

export type CheckStatus = "ok" | "warn" | "error";

export interface ComplianceCheck {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface CompliancePerson {
  participantId: string;
  name: string;
  role: "PARTICIPANT" | "SUPERVISOR";
  age: number;
  zip: string;
  street: string;
  city: string;
  consentGranted: boolean;
  hasAcceptedLicense: boolean;
  /** Anzahl Tage eingetragen / davon unterschrieben */
  entries: number;
  signedEntries: number;
}

export interface ComplianceInput {
  fundingBody: string;
  eventType: "DAY_CAMP" | "OVERNIGHT_CAMP";
  durationHours: number | null;
  overnightCount: number | null;
  endDate: string; // YYYY-MM-DD
  submissionDeadline: string | null; // YYYY-MM-DD
  people: CompliancePerson[];
  today?: Date;
}

export interface ComplianceResult {
  program: FundingProgram;
  checks: ComplianceCheck[];
  errors: number;
  warnings: number;
  readyToSubmit: boolean;
  /** Ob die strukturellen Grundvoraussetzungen der Maßnahme erfüllt sind (Dauer, Mindestzahl, Betreuung, Frist). */
  eventEligible: boolean;
  eligibleParticipantIds: string[];
}

export function residenceMatches(program: FundingProgram, zip: string): boolean {
  const type = detectMunicipalityType(zip);
  if (program.residenceRule === "STADT_MUENCHEN") return type === "STADT_MUENCHEN";
  if (program.residenceRule === "LANDKREIS") return type === "LANDKREIS";
  return isBavarianZip(zip);
}

const STATUS_ORDER: Record<CheckStatus, number> = { ok: 0, warn: 1, error: 2 };

export function evaluateCompliance(input: ComplianceInput): ComplianceResult {
  const program = getProgram(input.fundingBody);
  const L = program.limits;
  const checks: ComplianceCheck[] = [];
  const participants = input.people.filter((p) => p.role === "PARTICIPANT");
  const supervisors = input.people.filter((p) => p.role === "SUPERVISOR");

  // 1. Dauer / Übernachtungen
  if (input.eventType === "DAY_CAMP") {
    const ok = (input.durationHours ?? 0) >= L.minDurationHours;
    checks.push({
      id: "duration",
      label: `Mindestdauer ${L.minDurationHours} Std. pro Tag`,
      status: ok ? "ok" : "error",
      detail: ok
        ? `${input.durationHours} Std./Tag erfasst.`
        : `Nur ${input.durationHours ?? 0} Std./Tag – Maßnahme ist nicht förderfähig.`,
    });
  } else {
    const n = input.overnightCount ?? 0;
    checks.push({
      id: "overnights",
      label: `Übernachtungen (max. ${L.maxOvernights} anrechenbar)`,
      status: n < 1 ? "error" : n > L.maxOvernights ? "warn" : "ok",
      detail:
        n > L.maxOvernights
          ? `${n} Nächte erfasst – nur ${L.maxOvernights} werden gefördert.`
          : `${n} Nächte erfasst.`,
    });
  }

  // 2. Alter
  const ageOk = participants.filter((p) => p.age >= L.minAge && p.age < L.maxAge);
  const ageOut = participants.filter((p) => !(p.age >= L.minAge && p.age < L.maxAge));
  checks.push({
    id: "age",
    label: `Alter der Teilnehmenden (${L.minAge}–${L.maxAge - 1} Jahre)`,
    status: ageOut.length === 0 ? "ok" : "warn",
    detail:
      ageOut.length === 0
        ? `Alle ${participants.length} Teilnehmenden im förderfähigen Alter.`
        : `${ageOut.length} Person(en) außerhalb der Altersgrenze werden nicht gefördert: ${ageOut
            .slice(0, 5)
            .map((p) => `${p.name} (${p.age})`)
            .join(", ")}${ageOut.length > 5 ? " …" : ""}`,
  });

  // 3. Wohnort / zuständiger Förderträger
  const wrongResidence = participants.filter((p) => !residenceMatches(program, p.zip));
  checks.push({
    id: "residence",
    label: `Wohnsitz im Fördergebiet (${program.region})`,
    status: wrongResidence.length === 0 ? "ok" : "warn",
    detail:
      wrongResidence.length === 0
        ? "Alle Teilnehmenden wohnen im Fördergebiet."
        : `${wrongResidence.length} Person(en) wohnen außerhalb – im ${program.shortName}-PDF ausgeblendet, separater Export unter „Stadt / Landkreis“.`,
  });

  // 4. Vollständige Stammdaten
  const incomplete = input.people.filter(
    (p) => !p.street.trim() || !/^\d{5}$/.test(p.zip) || !p.city.trim()
  );
  checks.push({
    id: "masterdata",
    label: "Vollständige Anschrift aller Personen",
    status: incomplete.length === 0 ? "ok" : "error",
    detail:
      incomplete.length === 0
        ? "Name, Straße, PLZ, Wohnort und Alter sind vollständig."
        : `Unvollständig: ${incomplete.map((p) => p.name).join(", ")}`,
  });

  // 5. Mindestteilnehmerzahl
  checks.push({
    id: "minParticipants",
    label: `Mindestens ${L.minParticipants} förderfähige Teilnehmende`,
    status: ageOk.length >= L.minParticipants ? "ok" : "error",
    detail: `${ageOk.length} förderfähige Teilnehmende erfasst.`,
  });

  // 6. Betreuungsschlüssel (MSJ/KJR: Übernachtung 1:15 Pflicht – sonst gesamte Maßnahme 0 €; Tagesmaßnahme mind. 1 qualif. Person)
  const licensed = supervisors.filter((s) => s.hasAcceptedLicense);
  const required = Math.ceil(participants.length / L.participantsPerSupervisor);
  const isOvernight = input.eventType === "OVERNIGHT_CAMP";
  const ratioOk = isOvernight
    ? licensed.length >= required && required > 0
    : licensed.length >= 1;
  const ratioStatus: CheckStatus = !ratioOk
    ? "error"
    : !isOvernight && licensed.length < required
    ? "warn"
    : "ok";
  checks.push({
    id: "ratio",
    label: isOvernight
      ? `Betreuungsschlüssel 1:${L.participantsPerSupervisor} mit gültiger Lizenz`
      : "Qualifizierte Betreuung (mind. 1 Lizenz, Empfehlung 1:15)",
    status: ratioStatus,
    detail: isOvernight
      ? ratioOk
        ? `${licensed.length} lizenzierte Betreuende für ${participants.length} Teilnehmende (erforderlich: ${Math.max(required, 1)}).`
        : `${licensed.length} lizenzierte Betreuende für ${participants.length} Teilnehmende (erforderlich: ${Math.max(required, 1)}) – bei Unterschreitung ist die gesamte Maßnahme nicht förderfähig.`
      : ratioOk
      ? `${licensed.length} lizenzierte Betreuungsperson(en) für ${participants.length} Teilnehmende.`
      : "Keine qualifizierte Betreuungsperson mit gültiger Lizenz (Juleica/ÜL/Trainer) – Maßnahme nicht förderfähig.",
  });

  // 7. DSGVO-Einwilligung U16
  const missingConsent = participants.filter((p) => p.age < 16 && !p.consentGranted);
  checks.push({
    id: "consent",
    label: "DSGVO-Einwilligung der Erziehungsberechtigten (U16)",
    status: missingConsent.length === 0 ? "ok" : "warn",
    detail:
      missingConsent.length === 0
        ? "Für alle Minderjährigen unter 16 liegt eine Einwilligung vor."
        : `Einwilligung fehlt für: ${missingConsent
            .slice(0, 6)
            .map((p) => p.name)
            .join(", ")}${missingConsent.length > 6 ? " …" : ""}`,
  });

  // 8. Unterschriften (eine Unterschrift pro Person genügt auch bei mehrtägigen Maßnahmen)
  const totalPeople = input.people.length;
  const signedPeople = input.people.filter((p) => p.signedEntries > 0).length;
  const unsignedPeople = input.people.filter((p) => p.signedEntries === 0);
  checks.push({
    id: "signatures",
    label: "Eigenhändige Unterschriften",
    status: totalPeople > 0 && unsignedPeople.length === 0 ? "ok" : "error",
    detail: `${signedPeople} von ${totalPeople} Personen unterschrieben.${
      unsignedPeople.length > 0
        ? ` Ohne Unterschrift (keine Förderung!): ${unsignedPeople
            .slice(0, 6)
            .map((p) => p.name)
            .join(", ")}${unsignedPeople.length > 6 ? " …" : ""}`
        : ""
    }`,
  });

  // 9. Frist
  const today = input.today ?? new Date();
  const todayIso = today.toISOString().split("T")[0]!;
  if (input.submissionDeadline) {
    const overdue = todayIso > input.submissionDeadline;
    const eventOver = todayIso >= input.endDate;
    checks.push({
      id: "deadline",
      label: `Einreichungsfrist (${L.submissionWeeks} Wochen nach Ende)`,
      status: overdue ? "error" : eventOver ? "ok" : "warn",
      detail: overdue
        ? `Frist am ${input.submissionDeadline} abgelaufen.`
        : eventOver
        ? `Einreichung bis ${input.submissionDeadline} möglich.`
        : `Maßnahme läuft noch – Einreichung nach Ende bis ${input.submissionDeadline}.`,
    });
  }

  // Sortierung: Grün (ok) → Orange (warn) → Rot (error)
  checks.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);

  const errors = checks.filter((c) => c.status === "error").length;
  const warnings = checks.filter((c) => c.status === "warn").length;

  const eligibleParticipantIds = participants
    .filter(
      (p) =>
        p.age >= L.minAge &&
        p.age < L.maxAge &&
        p.signedEntries > 0 &&
        residenceMatches(program, p.zip)
    )
    .map((p) => p.participantId);

  const blockingIds = new Set(["duration", "overnights", "minParticipants", "ratio", "deadline"]);
  const eventEligible = !checks.some((c) => blockingIds.has(c.id) && c.status === "error");

  return {
    program,
    checks,
    errors,
    warnings,
    readyToSubmit: errors === 0,
    eventEligible,
    eligibleParticipantIds,
  };
}
