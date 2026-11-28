// src/types/subsidy.types.ts

export type MunicipalityType =
  | "STADT_MUENCHEN"
  | "LANDKREIS"
  | "OTHER"
  | "UNKNOWN";

export interface SubsidyCalculation {
  perPerson: number;
  total: number;
  eligibleParticipants: number;
  overnightsUsed: number;
}

export interface SupervisorRatioCheck {
  participantCount: number;
  supervisorCount: number;
  requiredSupervisors: number;
  isCompliant: boolean;
  missingCount: number;
}
