// src/lib/subsidy/municipalityDetector.ts
// PLZ → MSJ (Stadt München) / KJR (Landkreis München) Zuordnung

import type { MunicipalityType } from "@/types/subsidy.types";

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
