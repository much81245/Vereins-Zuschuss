// src/lib/import/columns.ts
// Spalten-Erkennung & Normalisierung für den Teilnehmer-Import (Excel, CSV, PDF, OCR).
// Läuft im Browser (Vorschau) und auf dem Server (Validierung).

export type ImportField =
  | "firstName"
  | "lastName"
  | "fullName"
  | "dateOfBirth"
  | "street"
  | "zip"
  | "city"
  | "zipCity"
  | "phone"
  | "email"
  | "role"
  | "juleica"
  | "guardianName"
  | "consent"
  | "ignore";

export const FIELD_LABELS: Record<ImportField, string> = {
  firstName: "Vorname",
  lastName: "Nachname",
  fullName: "Name (Vor- und Nachname)",
  dateOfBirth: "Geburtsdatum",
  street: "Straße/Nr.",
  zip: "PLZ",
  city: "Wohnort",
  zipCity: "PLZ + Ort",
  phone: "Telefon",
  email: "E-Mail",
  role: "Rolle (Teilnehmer/Betreuer)",
  juleica: "JULEICA-Nummer",
  guardianName: "Erziehungsberechtigte/r",
  consent: "Einwilligung (ja/nein)",
  ignore: "— ignorieren —",
};

const SYNONYMS: Array<[ImportField, RegExp]> = [
  ["firstName", /^(vorname|first ?name|rufname|given)/],
  ["lastName", /^(nachname|familienname|last ?name|surname|name ?\(nach)/],
  ["dateOfBirth", /(geburts|geb\.?|birth|dob|geboren)/],
  ["zipCity", /(plz.*(ort|wohnort|stadt)|postleitzahl.*ort)/],
  ["zip", /^(plz|postleitzahl|zip|postal)/],
  ["city", /^(ort|wohnort|stadt|city|gemeinde)/],
  ["street", /(stra(ß|ss)e|str\.|anschrift|adresse|address|street)/],
  ["phone", /(tel|handy|mobil|phone)/],
  ["email", /(e-?mail|mail)/],
  ["role", /(rolle|funktion|typ|role|betreuer\?)/],
  ["juleica", /(juleica|lizenz|license)/],
  ["guardianName", /(erziehungsberecht|eltern|sorgeberecht|guardian)/],
  ["consent", /(einwilligung|zustimmung|consent|dsgvo)/],
  ["fullName", /(name|teilnehm|person)/],
];

export function guessField(header: string): ImportField {
  const h = header.trim().toLowerCase().replace(/\s+/g, " ");
  if (!h) return "ignore";
  if (/^(nr|lfd|#|no)\.?$/.test(h)) return "ignore";
  if (/alter/.test(h) && !/geb/.test(h)) return "ignore";
  if (/unterschrift|signature/.test(h)) return "ignore";
  for (const [field, re] of SYNONYMS) {
    if (re.test(h)) return field;
  }
  return "ignore";
}

/** Erkennt, ob eine Zeile eine Kopfzeile ist (mind. 2 bekannte Spaltennamen) */
export function looksLikeHeader(cells: string[]): boolean {
  const known = cells.filter((c) => guessField(c) !== "ignore").length;
  const hasDate = cells.some((c) => parseGermanDate(c) !== null);
  return known >= 2 && !hasDate;
}

// ─── Normalisierung ───────────────────────────────────────────────────────

/** Akzeptiert 31.12.2014, 31.12.14, 2014-12-31, 31/12/2014, Excel-Seriennummern */
export function parseGermanDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return raw.toISOString().split("T")[0]!;
  }
  const s = String(raw).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return build(+m[1]!, +m[2]!, +m[3]!);

  m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (m) {
    let y = +m[3]!;
    if (y < 100) y += y > new Date().getFullYear() % 100 ? 1900 : 2000;
    return build(y, +m[2]!, +m[1]!);
  }

  // Excel-Seriennummer (Tage seit 1899-12-30)
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const n = parseFloat(s);
    if (n > 3000 && n < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
      return d.toISOString().split("T")[0]!;
    }
  }
  return null;

  function build(y: number, mo: number, d: number): string | null {
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
    const date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCMonth() !== mo - 1) return null;
    return date.toISOString().split("T")[0]!;
  }
}

export function splitFullName(full: string): { firstName: string; lastName: string } {
  const s = full.trim().replace(/\s+/g, " ");
  if (s.includes(",")) {
    const [last, first] = s.split(",").map((x) => x.trim());
    return { firstName: first ?? "", lastName: last ?? "" };
  }
  const parts = s.split(" ");
  if (parts.length === 1) return { firstName: parts[0]!, lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1]! };
}

export function parseRole(raw: string): "PARTICIPANT" | "SUPERVISOR" | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (/(betreu|übungsl|uebungsl|trainer|leit|coach|juleica|^b$|^ül$)/.test(s)) return "SUPERVISOR";
  return "PARTICIPANT";
}

export function parseYes(raw: string): boolean {
  return /^(ja|j|yes|y|x|true|1|✓|liegt vor|erteilt)$/i.test(raw.trim());
}

export interface ImportedPerson {
  firstName: string;
  lastName: string;
  dateOfBirth: string; // YYYY-MM-DD oder ""
  street: string;
  zip: string;
  city: string;
  phone: string;
  email: string;
  role: "PARTICIPANT" | "SUPERVISOR";
  juleica: string;
  guardianName: string;
  consent: boolean;
}

export function emptyPerson(): ImportedPerson {
  return {
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    street: "",
    zip: "",
    city: "",
    phone: "",
    email: "",
    role: "PARTICIPANT",
    juleica: "",
    guardianName: "",
    consent: false,
  };
}

export function mapRow(
  cells: string[],
  mapping: ImportField[],
  defaultRole: "PARTICIPANT" | "SUPERVISOR"
): ImportedPerson {
  const p = emptyPerson();
  p.role = defaultRole;
  mapping.forEach((field, i) => {
    const v = String(cells[i] ?? "").trim();
    if (!v) return;
    switch (field) {
      case "firstName":
        p.firstName = v;
        break;
      case "lastName":
        p.lastName = v;
        break;
      case "fullName": {
        const n = splitFullName(v);
        if (!p.firstName) p.firstName = n.firstName;
        if (!p.lastName) p.lastName = n.lastName;
        break;
      }
      case "dateOfBirth":
        p.dateOfBirth = parseGermanDate(v) ?? "";
        break;
      case "street":
        p.street = v;
        break;
      case "zip":
        p.zip = v.replace(/\D/g, "").slice(0, 5);
        break;
      case "city":
        p.city = v;
        break;
      case "zipCity": {
        const m = v.match(/(\d{5})\s*(.*)/);
        if (m) {
          p.zip = m[1]!;
          p.city = m[2]!.trim();
        } else p.city = v;
        break;
      }
      case "phone":
        p.phone = v;
        break;
      case "email":
        p.email = v;
        break;
      case "role":
        p.role = parseRole(v) ?? defaultRole;
        break;
      case "juleica":
        p.juleica = v;
        if (defaultRole === "PARTICIPANT" && v.length > 2) p.role = "SUPERVISOR";
        break;
      case "guardianName":
        p.guardianName = v;
        break;
      case "consent":
        p.consent = parseYes(v);
        break;
    }
  });
  return p;
}

export function validatePerson(p: ImportedPerson): string[] {
  const errors: string[] = [];
  if (!p.firstName) errors.push("Vorname fehlt");
  if (!p.lastName) errors.push("Nachname fehlt");
  if (!p.dateOfBirth) errors.push("Geburtsdatum fehlt/ungültig");
  if (!p.street) errors.push("Straße fehlt");
  if (!/^\d{5}$/.test(p.zip)) errors.push("PLZ ungültig");
  if (!p.city) errors.push("Ort fehlt");
  if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) errors.push("E-Mail ungültig");
  return errors;
}

// ─── Freitext (PDF / OCR) → Tabellenzeilen ────────────────────────────────

/**
 * Zerlegt eine Textzeile aus PDF/OCR in Zellen. Unterstützt Trennzeichen
 * (; | Tab, mehrere Leerzeichen) und erkennt sonst per Muster
 * „Name  Straße Nr  PLZ Ort  TT.MM.JJJJ“.
 */
export function splitTextLine(line: string): string[] {
  const l = line.replace(/ /g, " ").trim();
  if (!l) return [];
  for (const sep of ["\t", ";", "|"]) {
    if (l.includes(sep)) return l.split(sep).map((c) => c.trim());
  }
  if (/\s{2,}/.test(l)) return l.split(/\s{2,}/).map((c) => c.trim());

  // Muster-basierte Zerlegung
  const date = l.match(/\b(\d{1,2}[./]\d{1,2}[./]\d{2,4})\b/);
  const zipCity = l.match(/\b(\d{5})\s+([A-Za-zÄÖÜäöüß.\- ]+?)(?=\s+\d{1,2}[./]|\s*,|\s*$)/);
  let rest = l;
  const cells: string[] = [];
  if (date) rest = rest.replace(date[0], " ");
  if (zipCity) rest = rest.replace(zipCity[0], " ");
  // Straße = Wortfolge, die mit Hausnummer endet
  const street = rest.match(/([A-Za-zÄÖÜäöüß.\- ]+(?:str(?:aße|\.)?|weg|platz|allee|ring|gasse|[a-zäöüß]+)\s*\d+\s?[a-zA-Z]?)\b/i);
  if (street) rest = rest.replace(street[0], " ");
  const name = rest.replace(/[,]/g, " ").replace(/^\s*\d+[.)]?\s+/, "").replace(/\s+/g, " ").trim();
  cells.push(name, street?.[1]?.trim() ?? "", zipCity?.[1] ?? "", zipCity?.[2]?.trim() ?? "", date?.[1] ?? "");
  return cells;
}

export const TEXT_PATTERN_MAPPING: ImportField[] = ["fullName", "street", "zip", "city", "dateOfBirth"];

/** Wandelt Freitext in Kopfzeile + Zeilen um */
export function textToTable(text: string): { headers: string[]; rows: string[][]; mapping: ImportField[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  // Explizite Kopfzeile?
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const cells = splitTextLine(lines[i]!);
    if (cells.length >= 3 && looksLikeHeader(cells)) {
      const rows = lines
        .slice(i + 1)
        .map(splitTextLine)
        .filter((r) => r.length >= 2 && r.some((c) => /\d/.test(c)));
      return { headers: cells, rows, mapping: cells.map(guessField) };
    }
  }

  // Sonst: Zeilen mit Datum oder PLZ als Personenzeilen interpretieren
  const rows = lines
    .filter((l) => /\b\d{5}\b/.test(l) || /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/.test(l))
    .map(splitTextLine)
    .filter((r) => r.length >= 2);
  return {
    headers: TEXT_PATTERN_MAPPING.map((f) => FIELD_LABELS[f]),
    rows: rows.map((r) => (r.length === 5 ? r : [...r, "", "", "", "", ""].slice(0, Math.max(5, r.length)))),
    mapping: rows[0] && rows[0].length !== 5 ? rows[0].map((_, i) => TEXT_PATTERN_MAPPING[i] ?? "ignore") : TEXT_PATTERN_MAPPING,
  };
}
