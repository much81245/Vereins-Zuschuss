// src/lib/subsidy/programs.ts
// Regelwerk der unterstützten Förderprogramme (aktuell begrenzt auf Bayern).
//
// WICHTIG: Die Werte bilden die in der App hinterlegten Förderbedingungen ab
// und werden vom Richtlinien-Monitor (src/lib/guidelines/crawler.ts) gegen die
// Quellseiten der Förderträger geprüft. Vor einer echten Einreichung müssen sie
// mit der jeweils aktuellen Förderrichtlinie abgeglichen werden.

export type FundingBodyKey = "MSJ" | "BSJ" | "KJR";
export type ResidenceRule = "STADT_MUENCHEN" | "LANDKREIS" | "BAYERN";

export interface FundingProgram {
  key: FundingBodyKey;
  name: string;
  shortName: string;
  provider: string;
  region: string;
  residenceRule: ResidenceRule;
  /** Quellen, die der Richtlinien-Monitor überwacht */
  sources: Array<{ title: string; url: string }>;
  submissionEmail: string | null;
  rates: {
    /** € pro Person und Tag bei Tagesmaßnahmen */
    dayCamp: number;
    /** € pro Person und Übernachtung */
    overnight: number;
  };
  limits: {
    minDurationHours: number;
    maxOvernights: number;
    minAge: number;
    /** exklusiv: Alter < maxAge */
    maxAge: number;
    participantsPerSupervisor: number;
    minParticipants: number;
    submissionWeeks: number;
  };
  /** Anerkannte Qualifikationen für den Betreuungsschlüssel */
  acceptedLicenses: Array<"JULEICA" | "TRAINER_B" | "TRAINER_C" | "UEBUNGSLEITER_C">;
  requiredDocuments: string[];
  eligibleActivities: string[];
  excludedActivities: string[];
  legalNotes: string[];
}

const COMMON_LEGAL = [
  "Teilnahmelisten müssen eigenhändig (hier: elektronisch erfasst) unterschrieben sein – unvollständige Zeilen werden nicht gefördert.",
  "Für Minderjährige unter 16 Jahren ist die Einwilligung der Erziehungsberechtigten zur Datenverarbeitung erforderlich (Art. 8 DSGVO).",
  "Personenbezogene Daten dürfen nur für den Förderzweck verarbeitet und müssen nach Ablauf der Aufbewahrungsfrist gelöscht werden (Art. 5, 17 DSGVO).",
  "Zuwendungsrecht: Belege und Teilnahmelisten sind für Prüfungen aufzubewahren (in der Regel 5–10 Jahre, siehe Förderbescheid).",
];

export const FUNDING_PROGRAMS: Record<FundingBodyKey, FundingProgram> = {
  MSJ: {
    key: "MSJ",
    name: "Überfachliche Maßnahmen der Münchner Sportjugend",
    shortName: "MSJ",
    provider: "Münchner Sportjugend im BLSV e.V.",
    region: "Landeshauptstadt München",
    residenceRule: "STADT_MUENCHEN",
    sources: [
      { title: "Münchner Sportjugend – Startseite / Zuschüsse", url: "https://www.msj.de/" },
    ],
    submissionEmail: "zuschuss@msj.de",
    rates: { dayCamp: 5, overnight: 12 },
    limits: {
      minDurationHours: 2,
      maxOvernights: 21,
      minAge: 6,
      maxAge: 23,
      participantsPerSupervisor: 15,
      minParticipants: 5,
      submissionWeeks: 6,
    },
    acceptedLicenses: ["JULEICA", "UEBUNGSLEITER_C", "TRAINER_B", "TRAINER_C"],
    requiredDocuments: [
      "Teilnahmeliste für überfachliche Maßnahmen (MSJ-Vordruck) mit Unterschriften",
      "Kopie/Scan der Qualifikationen der Betreuenden (sofern keine MSJ-JULEICA-Nummer)",
      "Programm / Ausschreibung der Maßnahme",
    ],
    eligibleActivities: [
      "Mehrtägige Jugendfreizeiten & Zeltlager mit Gemeinschaftsprogramm",
      "Tagesausflüge, Ferienprogramme, Team- & Demokratiebildung",
      "Kreative Workshops, Spieleabende und außersportliche Bildung",
    ],
    excludedActivities: [
      "Reguläres wöchentliches Sport- und Mannschaftstraining",
      "Reine Wettkampffahrten, Ligaspiele oder Turnierteilnahmen",
      "Maßnahmen unter 2 Stunden Dauer",
    ],
    legalNotes: COMMON_LEGAL,
  },
  KJR: {
    key: "KJR",
    name: "Jugendmaßnahmen – Kreisjugendring München-Land",
    shortName: "KJR München-Land",
    provider: "Kreisjugendring München-Land",
    region: "Landkreis München",
    residenceRule: "LANDKREIS",
    sources: [
      { title: "Kreisjugendring München-Land", url: "https://www.kjr-muenchen-land.de/" },
    ],
    submissionEmail: null,
    rates: { dayCamp: 5, overnight: 12 },
    limits: {
      minDurationHours: 2,
      maxOvernights: 21,
      minAge: 6,
      maxAge: 23,
      participantsPerSupervisor: 15,
      minParticipants: 5,
      submissionWeeks: 6,
    },
    acceptedLicenses: ["JULEICA", "UEBUNGSLEITER_C", "TRAINER_B", "TRAINER_C"],
    requiredDocuments: [
      "Teilnahmeliste mit Unterschriften (nur Teilnehmende mit Wohnsitz im Landkreis)",
      "Programm der Maßnahme",
      "Nachweis der Qualifikation der Betreuenden",
    ],
    eligibleActivities: [
      "Freizeiten, Zeltlager und Tagesmaßnahmen der Jugendarbeit",
      "Bildungsmaßnahmen und Jugendleiterschulungen",
    ],
    excludedActivities: [
      "Reiner Trainings- und Wettkampfbetrieb",
      "Kommerzielle Angebote",
    ],
    legalNotes: COMMON_LEGAL,
  },
  BSJ: {
    key: "BSJ",
    name: "Förderung von Jugendmaßnahmen – Bayerische Sportjugend",
    shortName: "BSJ",
    provider: "Bayerische Sportjugend im BLSV e.V.",
    region: "Freistaat Bayern",
    residenceRule: "BAYERN",
    sources: [
      { title: "Bayerische Sportjugend", url: "https://www.bsj.org/" },
      { title: "BLSV – Förderprogramme", url: "https://www.blsv.de/" },
    ],
    submissionEmail: null,
    rates: { dayCamp: 5, overnight: 12 },
    limits: {
      minDurationHours: 2,
      maxOvernights: 21,
      minAge: 6,
      maxAge: 27,
      participantsPerSupervisor: 15,
      minParticipants: 7,
      submissionWeeks: 6,
    },
    acceptedLicenses: ["JULEICA", "UEBUNGSLEITER_C", "TRAINER_B", "TRAINER_C"],
    requiredDocuments: [
      "Antrag über das BSJ-/BLSV-Vereinsportal",
      "Teilnahmeliste mit Unterschriften",
      "Programm und Kostenaufstellung",
    ],
    eligibleActivities: [
      "Überfachliche Jugendmaßnahmen von Sportvereinen in Bayern",
      "Internationale Jugendbegegnungen",
    ],
    excludedActivities: ["Trainingslager mit reinem Leistungssportcharakter"],
    legalNotes: COMMON_LEGAL,
  },
};

export function getProgram(key: string | null | undefined): FundingProgram {
  return FUNDING_PROGRAMS[(key as FundingBodyKey) ?? "MSJ"] ?? FUNDING_PROGRAMS.MSJ;
}

/** Bayerische PLZ beginnen mit 63–97 (grob; inkl. Grenzbereiche). */
export function isBavarianZip(zip: string): boolean {
  const n = parseInt(zip.slice(0, 2), 10);
  return (n >= 80 && n <= 97) || n === 63;
}
