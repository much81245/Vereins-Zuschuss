// src/lib/subsidy/calculator.ts
// Zuschuss-Berechnungslogik (Regelwerk: src/lib/subsidy/programs.ts)

import type { SubsidyCalculation, SupervisorRatioCheck } from "@/types/subsidy.types";
import { FUNDING_PROGRAMS, getProgram } from "@/lib/subsidy/programs";

const MSJ = FUNDING_PROGRAMS.MSJ;

/** Standardwerte (MSJ) – für programmspezifische Werte getProgram() verwenden */
export const SUBSIDY_RATES = {
  DAY_CAMP: MSJ.rates.dayCamp,
  OVERNIGHT: MSJ.rates.overnight,
  MAX_OVERNIGHTS: MSJ.limits.maxOvernights,
  MIN_DURATION_HOURS: MSJ.limits.minDurationHours,
  PARTICIPANTS_PER_SUPERVISOR: MSJ.limits.participantsPerSupervisor,
  MIN_AGE: MSJ.limits.minAge,
  MAX_AGE: MSJ.limits.maxAge,
} as const;

export function calculateDayCampSubsidy(
  participantCount: number,
  dayCount: number,
  durationHoursPerDay: number,
  fundingBody?: string
): SubsidyCalculation {
  const p = getProgram(fundingBody);
  if (durationHoursPerDay < p.limits.minDurationHours) {
    return { perPerson: 0, total: 0, eligibleParticipants: 0, overnightsUsed: 0 };
  }
  const perPerson = dayCount * p.rates.dayCamp;
  return {
    perPerson,
    total: Math.round(perPerson * participantCount * 100) / 100,
    eligibleParticipants: participantCount,
    overnightsUsed: 0,
  };
}

export function calculateOvernightSubsidy(
  participantCount: number,
  overnightCount: number,
  fundingBody?: string
): SubsidyCalculation {
  const p = getProgram(fundingBody);
  const overnightsUsed = Math.min(overnightCount, p.limits.maxOvernights);
  const perPerson = overnightsUsed * p.rates.overnight;
  return {
    perPerson,
    total: Math.round(perPerson * participantCount * 100) / 100,
    eligibleParticipants: participantCount,
    overnightsUsed,
  };
}

/** Betreuungsschlüssel-Check (Standard 1:15) */
export function checkSupervisorRatio(
  participantCount: number,
  supervisorCount: number,
  fundingBody?: string
): SupervisorRatioCheck {
  const ratio = getProgram(fundingBody).limits.participantsPerSupervisor;
  const requiredSupervisors = Math.ceil(participantCount / ratio);
  const isCompliant = supervisorCount >= requiredSupervisors;
  return {
    participantCount,
    supervisorCount,
    requiredSupervisors,
    isCompliant,
    missingCount: isCompliant ? 0 : requiredSupervisors - supervisorCount,
  };
}

/** Exaktes Alter in Jahren zu einem Stichtag */
export function ageAt(dateOfBirth: Date, refDate: Date): number {
  let age = refDate.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const m = refDate.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (m < 0 || (m === 0 && refDate.getUTCDate() < dateOfBirth.getUTCDate())) age--;
  return Math.max(0, age);
}

/** Altersprüfung für Förderfähigkeit am ersten Veranstaltungstag */
export function isAgeEligible(
  dateOfBirth: Date,
  eventStartDate: Date,
  fundingBody?: string
): boolean {
  const p = getProgram(fundingBody);
  const age = ageAt(dateOfBirth, eventStartDate);
  return age >= p.limits.minAge && age < p.limits.maxAge;
}
