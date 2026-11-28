// src/lib/subsidy/calculator.ts
// MSJ Zuschuss-Berechnungslogik

import type { SubsidyCalculation, SupervisorRatioCheck } from "@/types/subsidy.types";

export const SUBSIDY_RATES = {
  DAY_CAMP: 5.0,    // € pro Tag / Person (ab 2h Dauer)
  OVERNIGHT: 12.0,  // € pro Übernachtung / Person
  MAX_OVERNIGHTS: 21, // maximal anrechenbare Übernachtungen
  MIN_DURATION_HOURS: 2, // Mindeststunden für Tagesmaßnahme
  PARTICIPANTS_PER_SUPERVISOR: 15, // Betreuungsschlüssel
  MIN_AGE: 6,
  MAX_AGE: 23,
} as const;

/** Zuschussberechnung für Tagesmaßnahmen */
export function calculateDayCampSubsidy(
  participantCount: number,
  dayCount: number,
  durationHoursPerDay: number
): SubsidyCalculation {
  if (durationHoursPerDay < SUBSIDY_RATES.MIN_DURATION_HOURS) {
    return { perPerson: 0, total: 0, eligibleParticipants: 0, overnightsUsed: 0 };
  }
  const perPerson = dayCount * SUBSIDY_RATES.DAY_CAMP;
  return {
    perPerson,
    total: Math.round(perPerson * participantCount * 100) / 100,
    eligibleParticipants: participantCount,
    overnightsUsed: 0,
  };
}

/** Zuschussberechnung für Übernachtungsfreizeiten */
export function calculateOvernightSubsidy(
  participantCount: number,
  overnightCount: number
): SubsidyCalculation {
  const overnightsUsed = Math.min(overnightCount, SUBSIDY_RATES.MAX_OVERNIGHTS);
  const perPerson = overnightsUsed * SUBSIDY_RATES.OVERNIGHT;
  return {
    perPerson,
    total: Math.round(perPerson * participantCount * 100) / 100,
    eligibleParticipants: participantCount,
    overnightsUsed,
  };
}

/** Betreuungsschlüssel-Check: 1 Betreuer pro 15 Teilnehmer */
export function checkSupervisorRatio(
  participantCount: number,
  supervisorCount: number
): SupervisorRatioCheck {
  const requiredSupervisors = Math.ceil(
    participantCount / SUBSIDY_RATES.PARTICIPANTS_PER_SUPERVISOR
  );
  const isCompliant = supervisorCount >= requiredSupervisors;
  return {
    participantCount,
    supervisorCount,
    requiredSupervisors,
    isCompliant,
    missingCount: isCompliant ? 0 : requiredSupervisors - supervisorCount,
  };
}

/** Altersprüfung für Förderfähigkeit (6–23 Jahre am ersten Veranstaltungstag) */
export function isAgeEligible(
  dateOfBirth: Date,
  eventStartDate: Date
): boolean {
  const ageMs = eventStartDate.getTime() - dateOfBirth.getTime();
  const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
  return ageYears >= SUBSIDY_RATES.MIN_AGE && ageYears < SUBSIDY_RATES.MAX_AGE;
}
