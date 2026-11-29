// src/lib/subsidy/municipalityDetector.ts
// PLZ → MSJ (Stadt München) / KJR (Landkreis München) Zuordnung

import type { MunicipalityType } from "@/types/subsidy.types";
import { FUNDING_PROGRAMS, type FundingBodyKey } from "@/lib/subsidy/programs";

/** PLZ-Bereiche der Stadt München (inkl. aller Stadtteile) */
const STADT_MUENCHEN_ZIP_RANGES: Array<[number, number]> = [
  [80331, 80939],
  [81241, 81929],
];

/**
 * Ausgewählte PLZ im Landkreis München (Quelle: KJR München-Land)
 * → https://www.kjr-muenchen-land.de/
 */
const LANDKREIS_MUENCHEN_ZIPS = new Set([
  "82008", // Unterhaching
  "82031", // Grünwald
  "82041", // Oberhaching
  "82049", // Pullach
  "82054", // Sauerlach
  "82061", // Neuried
  "82064", // Straßlach-Dingharting
  "82065", // Baierbrunn
  "82069", // Schäftlarn
  "82178", // Puchheim (Teile LK)
  "85521", // Ottobrunn
  "85540", // Haar
  "85551", // Kirchheim bei München
  "85560", // Ebersberg (Teile)
  "85567", // Grafing
  "85570", // Markt Schwaben
  "85579", // Neubiberg
  "85586", // Poing
  "85591", // Vaterstetten
  "85598", // Baldham
  "85599", // Vaterstetten
  "85604", // Zorneding
  "85716", // Unterschleißheim
  "85737", // Ismaning
  "85748", // Garching
  "85757", // Karlsfeld
  "85764", // Oberschleißheim
  "82152", // Planegg
  "82166", // Gräfelfing
  "82194", // Gröbenzell
  "82205", // Gilching
  "82211", // Herrsching
  "82223", // Eichenau
  "82229", // Seefeld
  "82239", // Alling
  "82256", // Fürstenfeldbruck
]);

export function detectMunicipalityType(zip: string): MunicipalityType {
  const trimmed = zip.trim().replace(/\s/g, "");
  if (!/^\d{5}$/.test(trimmed)) return "UNKNOWN";

  const zipNum = parseInt(trimmed, 10);

  for (const [min, max] of STADT_MUENCHEN_ZIP_RANGES) {
    if (zipNum >= min && zipNum <= max) return "STADT_MUENCHEN";
  }

  if (LANDKREIS_MUENCHEN_ZIPS.has(trimmed)) return "LANDKREIS";

  return "OTHER";
}

/** Teilt eine Teilnehmerliste in MSJ- und KJR-Listen auf */
export function splitParticipantsByMunicipality<
  T extends { zip: string }
>(participants: T[]): { msj: T[]; kjr: T[]; other: T[] } {
  return participants.reduce(
    (acc, p) => {
      const type = detectMunicipalityType(p.zip);
      if (type === "STADT_MUENCHEN") acc.msj.push(p);
      else if (type === "LANDKREIS") acc.kjr.push(p);
      else acc.other.push(p);
      return acc;
    },
    { msj: [] as T[], kjr: [] as T[], other: [] as T[] }
  );
}

export interface SplitOptimizablePerson {
  role: "PARTICIPANT" | "SUPERVISOR";
  zip: string;
  age: number;
  entries: number;
  hasAcceptedLicense: boolean;
}

export interface SplitAllocationResult<T extends SplitOptimizablePerson> {
  msj: { participants: T[]; supervisors: T[]; subsidyEur: number };
  kjr: { participants: T[]; supervisors: T[]; subsidyEur: number };
  other: { participants: T[]; supervisors: T[] };
  totalOptimizedEur: number;
}

/**
 * Teilt Teilnehmende per PLZ auf (MSJ / KJR / Sonstige) und weist lizenzierte Betreuende
 * unabhängig von deren eigenem Wohnort so zu, dass der maximale Gesamtzuschuss entsteht.
 */
export function optimizeSplitWithSupervisors<T extends SplitOptimizablePerson>(
  people: T[],
  opts: {
    eventType: string;
    overnightCount?: number | null;
    primaryFundingBody?: string;
  }
): SplitAllocationResult<T> {
  const participants = people.filter((p) => p.role === "PARTICIPANT");
  const supervisors = people.filter((p) => p.role === "SUPERVISOR");
  const { msj, kjr, other } = splitParticipantsByMunicipality(participants);

  const licensed = supervisors.filter((s) => s.hasAcceptedLicense);
  const unlicensed = supervisors.filter((s) => !s.hasAcceptedLicense);
  const isOvernight = opts.eventType === "OVERNIGHT_CAMP";

  const bucketStats = (key: "MSJ" | "KJR", list: T[]) => {
    const prog = FUNDING_PROGRAMS[key];
    const eligible = list.filter((p) => p.age >= prog.limits.minAge && p.age < prog.limits.maxAge);
    const ratioNeeded = list.length > 0 ? Math.max(1, Math.ceil(list.length / prog.limits.participantsPerSupervisor)) : 0;
    const minLicensed = eligible.length >= prog.limits.minParticipants ? (isOvernight ? ratioNeeded : 1) : 0;
    const potentialEur =
      eligible.length >= prog.limits.minParticipants
        ? eligible.reduce((sum, p) => {
            const r = isOvernight
              ? Math.min(opts.overnightCount ?? 0, prog.limits.maxOvernights) * prog.rates.overnight
              : p.entries * prog.rates.dayCamp;
            return sum + r;
          }, 0)
        : 0;
    return { ratioNeeded, minLicensed, potentialEur };
  };

  const msjStats = bucketStats("MSJ", msj);
  const kjrStats = bucketStats("KJR", kjr);

  let bestMsj = licensed.length;
  let bestKjr = 0;
  let bestScore = -1;
  let bestRatioScore = -1;
  let bestPrimaryCount = -1;

  for (let sMsj = 0; sMsj <= licensed.length; sMsj++) {
    const sKjr = licensed.length - sMsj;
    const msjEur = msjStats.potentialEur > 0 && sMsj >= msjStats.minLicensed ? msjStats.potentialEur : 0;
    const kjrEur = kjrStats.potentialEur > 0 && sKjr >= kjrStats.minLicensed ? kjrStats.potentialEur : 0;
    const totalEur = msjEur + kjrEur;
    const ratioScore =
      (msjStats.potentialEur > 0 && sMsj >= msjStats.ratioNeeded ? 1 : 0) +
      (kjrStats.potentialEur > 0 && sKjr >= kjrStats.ratioNeeded ? 1 : 0);
    const primaryCount = opts.primaryFundingBody === "KJR" ? sKjr : sMsj;

    if (
      totalEur > bestScore ||
      (totalEur === bestScore && ratioScore > bestRatioScore) ||
      (totalEur === bestScore && ratioScore === bestRatioScore && primaryCount > bestPrimaryCount)
    ) {
      bestScore = totalEur;
      bestRatioScore = ratioScore;
      bestPrimaryCount = primaryCount;
      bestMsj = sMsj;
      bestKjr = sKjr;
    }
  }

  const msjSups = licensed.slice(0, bestMsj);
  const kjrSups = licensed.slice(bestMsj, bestMsj + bestKjr);
  if (opts.primaryFundingBody === "KJR" && kjr.length > 0) {
    kjrSups.push(...unlicensed);
  } else {
    msjSups.push(...unlicensed);
  }

  const msjFinalEur =
    msjStats.potentialEur > 0 && bestMsj >= msjStats.minLicensed ? msjStats.potentialEur : 0;
  const kjrFinalEur =
    kjrStats.potentialEur > 0 && bestKjr >= kjrStats.minLicensed ? kjrStats.potentialEur : 0;

  return {
    msj: { participants: msj, supervisors: msjSups, subsidyEur: msjFinalEur },
    kjr: { participants: kjr, supervisors: kjrSups, subsidyEur: kjrFinalEur },
    other: { participants: other, supervisors: [] },
    totalOptimizedEur: msjFinalEur + kjrFinalEur,
  };
}
export type { FundingBodyKey };
