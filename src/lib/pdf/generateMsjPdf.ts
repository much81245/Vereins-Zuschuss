// src/lib/pdf/generateMsjPdf.ts
// Befüllt das offizielle MSJ-Formular „Teilnahmeliste für überfachliche Maßnahmen“
// (AcroForm unter public/templates/msj-teilnahmeliste.pdf) und setzt die elektronisch
// erfassten Unterschriften als Bild in die Felder „Eigenhändige Unterschrift“ ein.
//
// Anhänge:
//   • Antragsübersicht mit Zuschussberechnung, Antrags-Check und Unterschrift der
//     Vereinsvertretung
//   • Certificate of Integrity (Hash-Kette aller Unterschriften)
//
// Fehlt die Vorlage, wird ein layout-ähnliches A4-Querformular erzeugt.

import fs from "fs";
import path from "path";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type PDFForm,
} from "pdf-lib";
import type { IntegrityDetail } from "@/types/signature.types";
import type { ComplianceCheck } from "@/lib/subsidy/compliance";

export interface PdfSupervisorRow {
  name: string;
  juleicaNumber: string;
  fullAddress: string;
  age: number;
  signaturePng: Uint8Array | null;
  signatureText: string;
}

export interface PdfParticipantRow {
  name: string;
  street: string;
  zip: string;
  city: string;
  age: number;
  signaturePng: Uint8Array | null;
  signatureText: string;
}

export interface MsjPdfInput {
  clubName: string;
  clubAddress: string;
  eventTitle: string;
  eventTypeLabel: string;
  location: string | null;
  startDateDe: string;
  endDateDe: string;
  fundingBody: string;
  programName: string;
  subsidyExpectedEur: string;
  subsidySecuredEur: string;
  supervisors: PdfSupervisorRow[];
  participants: PdfParticipantRow[];
  checks: ComplianceCheck[];
  submitter: {
    name: string;
    role: string;
    signedAt: string;
    signaturePng: Uint8Array | null;
  } | null;
  integrityValid: boolean;
  integrityDetails: IntegrityDetail[];
  datasetHash: string | null;
}

const A4_LANDSCAPE: [number, number] = [841.89, 595.28];
const DARK = rgb(0.08, 0.1, 0.14);
const MUTED = rgb(0.35, 0.4, 0.48);

function sanitize(text: string): string {
  // StandardFonts (Helvetica) unterstützen nur WinAnsi
  return text
    .replace(/[„“”]/g, '"')
    .replace(/[‚‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF€]/g, " ");
}

function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  let str = sanitize(text);
  while (str.length > 1 && font.widthOfTextAtSize(str, size) > maxWidth) {
    str = str.slice(0, -1);
  }
  return str;
}

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  maxWidth = 760,
  color = DARK
) {
  page.drawText(fit(text, font, size, maxWidth), { x, y, size, font, color });
}

function drawImageInBox(
  page: PDFPage,
  img: PDFImage,
  box: { x: number; y: number; width: number; height: number }
) {
  const padX = 1;
  const padY = 0.25;
  const scale = Math.min((box.width - padX * 2) / img.width, (box.height - padY * 2) / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  page.drawImage(img, {
    x: box.x + Math.max(padX, Math.min(8, (box.width - w) / 4)),
    y: box.y + (box.height - h) / 2,
    width: w,
    height: h,
  });
}

/** Wrap long text into lines that fit the width */
function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = sanitize(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ─── Vorlage befüllen ─────────────────────────────────────────────────────

function setField(form: PDFForm, name: string, value: string) {
  try {
    form.getTextField(name).setText(sanitize(value));
  } catch {
    // Feld existiert in dieser Vorlagenversion nicht
  }
}

function widgetBox(form: PDFForm, name: string, pdfDoc: PDFDocument) {
  try {
    const field = form.getTextField(name);
    const widget = field.acroField.getWidgets()[0];
    if (!widget) return null;
    const rect = widget.getRectangle();
    const pageRef = widget.P();
    const page = pdfDoc.getPages().find((p) => p.ref === pageRef) ?? null;
    return page ? { page, rect } : null;
  } catch {
    return null;
  }
}

async function fillTemplate(
  pdfDoc: PDFDocument,
  input: MsjPdfInput,
  font: PDFFont
): Promise<{ overflowParticipants: PdfParticipantRow[]; overflowSupervisors: PdfSupervisorRow[] }> {
  const form = pdfDoc.getForm();
  const suffixes = ["", "_2", "_3"];
  for (const sfx of suffixes) {
    setField(form, `Verein${sfx}`, input.clubName);
    setField(form, `Bez der Maßnahme${sfx}`, input.eventTitle);
    setField(form, `Von${sfx}`, input.startDateDe);
    setField(form, `Bis${sfx}`, input.endDateDe);
  }

  const imagesToDraw: Array<{ name: string; png: Uint8Array }> = [];

  input.supervisors.slice(0, 10).forEach((s, i) => {
    const n = i + 1;
    setField(form, `Teilnehmende Betreuungsperson Vorund Nachname${n}`, s.name);
    setField(form, `JULEICANummer${n}`, s.juleicaNumber);
    setField(form, `Vollständige Anschrift StraßeNr PLZ Wohnort${n}`, s.fullAddress);
    setField(form, `Alter${n}`, String(s.age));
    const sigName = `Eigenhändige Unterschrift${n}`;
    if (s.signaturePng) imagesToDraw.push({ name: sigName, png: s.signaturePng });
    else setField(form, sigName, s.signatureText);
  });

  input.participants.slice(0, 60).forEach((p, i) => {
    const n = i + 1;
    setField(form, `Teilnehmende Person Vorund Nachname${n}`, p.name);
    setField(form, `StraßeNr${n}`, p.street);
    setField(form, `PLZ${n}`, p.zip);
    setField(form, `Wohnort${n}`, p.city);
    setField(form, `Alter MaßnBeginn${n}`, String(p.age));
    const sigName = n <= 10 ? `Eigenhändige Unterschrift${n}_2` : `Eigenhändige Unterschrift${n}`;
    if (p.signaturePng) imagesToDraw.push({ name: sigName, png: p.signaturePng });
    else setField(form, sigName, p.signatureText);
  });

  // Positionen der Unterschriftsfelder vor dem Flatten ermitteln
  const placements: Array<{ page: PDFPage; rect: { x: number; y: number; width: number; height: number }; png: Uint8Array }> = [];
  for (const item of imagesToDraw) {
    const box = widgetBox(form, item.name, pdfDoc);
    if (box) placements.push({ ...box, png: item.png });
  }

  form.updateFieldAppearances(font);
  form.flatten();

  for (const p of placements) {
    try {
      const img = await pdfDoc.embedPng(p.png);
      drawImageInBox(p.page, img, p.rect);
    } catch (err) {
      console.error("[pdf] Unterschrift konnte nicht eingebettet werden:", err);
    }
  }

  return {
    overflowParticipants: input.participants.slice(60),
    overflowSupervisors: input.supervisors.slice(10),
  };
}

// ─── Generierte Tabellen (Fallback & Überlauf) ────────────────────────────

interface Column {
  header: string;
  width: number;
}

async function drawGeneratedTable(
  pdfDoc: PDFDocument,
  title: string,
  input: MsjPdfInput,
  columns: Column[],
  rows: Array<{ cells: string[]; signaturePng: Uint8Array | null; signatureText: string }>,
  startNumber: number,
  font: PDFFont,
  fontBold: PDFFont
) {
  const rowH = 22;
  const perPage = 20;
  for (let offset = 0; offset < Math.max(rows.length, 1); offset += perPage) {
    const page = pdfDoc.addPage(A4_LANDSCAPE);
    drawText(page, "Teilnahmeliste für überfachliche Maßnahmen", 34, 550, fontBold, 15);
    drawText(
      page,
      `Verein: ${input.clubName}    Bez. der Maßnahme: ${input.eventTitle}    Von: ${input.startDateDe}    Bis: ${input.endDateDe}`,
      34,
      528,
      font,
      9.5,
      770
    );
    drawText(page, title, 34, 505, fontBold, 10, 770, rgb(0.55, 0.1, 0.4));

    const top = 495;
    const totalW = columns.reduce((a, c) => a + c.width, 0);
    page.drawRectangle({
      x: 34,
      y: top - 22,
      width: totalW,
      height: 22,
      color: rgb(0.95, 0.96, 0.98),
      borderColor: rgb(0.3, 0.3, 0.3),
      borderWidth: 0.6,
    });
    let cx = 34;
    for (const c of columns) {
      drawText(page, c.header, cx + 3, top - 14, fontBold, 7.5, c.width - 6);
      cx += c.width;
    }

    const slice = rows.slice(offset, offset + perPage);
    for (let i = 0; i < slice.length; i++) {
      const r = slice[i]!;
      const y = top - 22 - (i + 1) * rowH;
      page.drawRectangle({
        x: 34,
        y,
        width: totalW,
        height: rowH,
        borderColor: rgb(0.35, 0.35, 0.35),
        borderWidth: 0.5,
      });
      let x = 34;
      const cells = [String(startNumber + offset + i), ...r.cells];
      for (let c = 0; c < columns.length; c++) {
        const col = columns[c]!;
        if (c > 0) {
          page.drawLine({
            start: { x, y },
            end: { x, y: y + rowH },
            thickness: 0.5,
            color: rgb(0.35, 0.35, 0.35),
          });
        }
        const isSig = c === columns.length - 1;
        if (isSig && r.signaturePng) {
          try {
            const img = await pdfDoc.embedPng(r.signaturePng);
            drawImageInBox(page, img, { x, y, width: col.width, height: rowH });
          } catch {
            drawText(page, r.signatureText, x + 3, y + 5, font, 7, col.width - 6);
          }
        } else {
          const text = isSig ? r.signatureText : cells[c] ?? "";
          drawText(page, text, x + 3, y + 5, font, 8, col.width - 6);
        }
        x += col.width;
      }
    }
  }
}

const SUP_COLUMNS: Column[] = [
  { header: "Nr.", width: 28 },
  { header: "Betreuungsperson (Vor- und Nachname)", width: 170 },
  { header: "JULEICA-Nummer", width: 110 },
  { header: "Vollständige Anschrift", width: 265 },
  { header: "Alter", width: 40 },
  { header: "Eigenhändige Unterschrift", width: 160 },
];

const PART_COLUMNS: Column[] = [
  { header: "Nr.", width: 28 },
  { header: "Teilnehmende Person (Vor- und Nachname)", width: 180 },
  { header: "Straße/Nr.", width: 150 },
  { header: "PLZ", width: 50 },
  { header: "Wohnort", width: 120 },
  { header: "Alter (Maßn.-Beginn)", width: 75 },
  { header: "Eigenhändige Unterschrift", width: 170 },
];

// ─── Antragsübersicht & Bestätigung ───────────────────────────────────────

async function drawSummaryPage(
  pdfDoc: PDFDocument,
  input: MsjPdfInput,
  font: PDFFont,
  fontBold: PDFFont
) {
  const page = pdfDoc.addPage(A4_LANDSCAPE);
  drawText(page, "Zuschussantrag – Übersicht & Bestätigung der Vereinsvertretung", 40, 545, fontBold, 16);
  drawText(page, `${input.programName} (${input.fundingBody})`, 40, 524, font, 10, 760, MUTED);

  const facts: Array<[string, string]> = [
    ["Verein", `${input.clubName}, ${input.clubAddress}`],
    ["Maßnahme", input.eventTitle],
    ["Art", input.eventTypeLabel],
    ["Zeitraum", `${input.startDateDe} – ${input.endDateDe}`],
    ["Ort", input.location ?? "—"],
    ["Teilnehmende / Betreuende", `${input.participants.length} / ${input.supervisors.length}`],
    ["Beantragter Zuschuss (unterschrieben & förderfähig)", `${input.subsidySecuredEur} EUR`],
    ["Rechnerisch möglich (alle Einträge)", `${input.subsidyExpectedEur} EUR`],
  ];
  let y = 494;
  for (const [k, v] of facts) {
    drawText(page, k, 40, y, fontBold, 9.5, 250);
    drawText(page, v, 300, y, font, 9.5, 500);
    y -= 16;
  }

  y -= 8;
  drawText(page, "Automatischer Antrags-Check", 40, y, fontBold, 11);
  y -= 16;
  for (const c of input.checks) {
    const color =
      c.status === "ok" ? rgb(0.08, 0.48, 0.22) : c.status === "warn" ? rgb(0.7, 0.45, 0.02) : rgb(0.75, 0.12, 0.12);
    const label = c.status === "ok" ? "OK" : c.status === "warn" ? "HINWEIS" : "FEHLT";
    drawText(page, label, 40, y, fontBold, 8.5, 60, color);
    drawText(page, c.label, 100, y, fontBold, 8.5, 230);
    drawText(page, c.detail, 335, y, font, 8, 470, MUTED);
    y -= 13;
  }

  // Unterschriftsblock
  const boxY = 50;
  page.drawRectangle({
    x: 40,
    y: boxY,
    width: 760,
    height: 105,
    borderColor: rgb(0.6, 0.65, 0.72),
    borderWidth: 0.8,
  });
  const lines = wrap(
    "Hiermit bestätige ich die Richtigkeit und Vollständigkeit der Angaben. Die Maßnahme wurde wie angegeben durchgeführt. Die Teilnehmenden haben ihre Teilnahme eigenhändig (elektronisch) unterschrieben; Einwilligungen nach DSGVO liegen vor bzw. sind im Antrags-Check ausgewiesen.",
    font,
    8.5,
    740
  );
  let ly = boxY + 90;
  for (const l of lines) {
    page.drawText(l, { x: 50, y: ly, size: 8.5, font, color: DARK });
    ly -= 11;
  }
  page.drawLine({ start: { x: 50, y: boxY + 18 }, end: { x: 330, y: boxY + 18 }, thickness: 0.6, color: MUTED });
  page.drawLine({ start: { x: 400, y: boxY + 18 }, end: { x: 780, y: boxY + 18 }, thickness: 0.6, color: MUTED });
  drawText(page, "Ort, Datum", 50, boxY + 7, font, 7.5, 200, MUTED);
  drawText(page, "Unterschrift der Vereinsvertretung (Name, Funktion)", 400, boxY + 7, font, 7.5, 380, MUTED);

  if (input.submitter) {
    drawText(page, input.submitter.signedAt, 50, boxY + 23, font, 9.5, 270);
    if (input.submitter.signaturePng) {
      try {
        const img = await pdfDoc.embedPng(input.submitter.signaturePng);
        drawImageInBox(page, img, { x: 400, y: boxY + 19, width: 200, height: 40 });
      } catch {
        /* ignore */
      }
    }
    drawText(page, `${input.submitter.name}, ${input.submitter.role}`, 610, boxY + 23, font, 9, 175);
  } else {
    drawText(page, "ENTWURF – noch nicht von der Vereinsvertretung unterschrieben", 400, boxY + 40, fontBold, 10, 380, rgb(0.75, 0.12, 0.12));
  }
}

function drawCertificatePage(pdfDoc: PDFDocument, input: MsjPdfInput, font: PDFFont, fontBold: PDFFont) {
  const page = pdfDoc.addPage(A4_LANDSCAPE);
  drawText(page, "Certificate of Integrity – Kryptografisches Audit-Protokoll", 40, 545, fontBold, 16, 760, rgb(0.06, 0.12, 0.25));
  drawText(
    page,
    `Verein: ${input.clubName}  |  Maßnahme: ${input.eventTitle}  |  Förderträger: ${input.fundingBody}`,
    40,
    520,
    font,
    9.5,
    760,
    MUTED
  );
  drawText(
    page,
    `Hash-Kette: ${input.integrityValid ? "VERIFIZIERT (keine Manipulation erkannt)" : "WARNUNG: Abweichung erkannt"}  |  Erstellt: ${new Date().toISOString()}`,
    40,
    498,
    fontBold,
    10,
    760,
    input.integrityValid ? rgb(0.08, 0.48, 0.22) : rgb(0.75, 0.12, 0.12)
  );
  if (input.datasetHash) {
    drawText(page, `Datensatz-Hash bei Einreichung (SHA-256): ${input.datasetHash}`, 40, 482, font, 8.5, 760, MUTED);
  }
  drawText(
    page,
    "Jede Unterschrift ist per SHA-256 mit Server-Zeitstempel und dem Hash der vorherigen Unterschrift verkettet. Unterschriftsbilder werden AES-256-GCM-verschlüsselt gespeichert.",
    40,
    466,
    font,
    8,
    760,
    MUTED
  );

  let y = 440;
  const cols: Array<[string, number]> = [["Lfd.", 40], ["Anwesenheits-ID", 80], ["Hash (Vorschau)", 280], ["Server-Zeitstempel (UTC)", 400], ["Status", 640]];
  for (const [h, x] of cols) drawText(page, h, x, y, fontBold, 8.5, 200);
  y -= 16;
  const details = input.integrityDetails.slice(0, 24);
  details.forEach((d, i) => {
    drawText(page, String(i + 1), 40, y, font, 8, 30);
    drawText(page, d.attendanceId, 80, y, font, 8, 190);
    drawText(page, d.hashPreview, 280, y, fontBold, 8, 110);
    drawText(page, d.signedAt, 400, y, font, 8, 230);
    drawText(page, d.isValid ? "GÜLTIG" : "UNGÜLTIG", 640, y, fontBold, 8, 100, d.isValid ? rgb(0.08, 0.48, 0.22) : rgb(0.75, 0.12, 0.12));
    y -= 15;
  });
  if (input.integrityDetails.length > details.length) {
    drawText(page, `… sowie ${input.integrityDetails.length - details.length} weitere verifizierte Einträge.`, 40, y, font, 8, 600, MUTED);
  }
}

// ─── Einstiegspunkt ───────────────────────────────────────────────────────

export async function generateMsjPdf(input: MsjPdfInput): Promise<Uint8Array> {
  const templatePath = path.join(process.cwd(), "public", "templates", "msj-teilnahmeliste.pdf");
  const hasTemplate = fs.existsSync(templatePath);

  const pdfDoc = hasTemplate ? await PDFDocument.load(fs.readFileSync(templatePath)) : await PDFDocument.create();
  pdfDoc.setTitle(`Teilnahmeliste – ${sanitize(input.eventTitle)}`);
  pdfDoc.setProducer("Fördy");

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const toRows = {
    sup: (list: PdfSupervisorRow[]) =>
      list.map((s) => ({
        cells: [s.name, s.juleicaNumber, s.fullAddress, String(s.age)],
        signaturePng: s.signaturePng,
        signatureText: s.signatureText,
      })),
    part: (list: PdfParticipantRow[]) =>
      list.map((p) => ({
        cells: [p.name, p.street, p.zip, p.city, String(p.age)],
        signaturePng: p.signaturePng,
        signatureText: p.signatureText,
      })),
  };

  if (hasTemplate && pdfDoc.getPageCount() >= 3) {
    const overflow = await fillTemplate(pdfDoc, input, font);
    if (overflow.overflowSupervisors.length > 0) {
      await drawGeneratedTable(pdfDoc, "Weitere Betreuungspersonen", input, SUP_COLUMNS, toRows.sup(overflow.overflowSupervisors), 11, font, fontBold);
    }
    if (overflow.overflowParticipants.length > 0) {
      await drawGeneratedTable(pdfDoc, "Weitere Teilnehmende", input, PART_COLUMNS, toRows.part(overflow.overflowParticipants), 61, font, fontBold);
    }
  } else {
    await drawGeneratedTable(pdfDoc, "Teilnehmende Betreuungspersonen", input, SUP_COLUMNS, toRows.sup(input.supervisors), 1, font, fontBold);
    await drawGeneratedTable(pdfDoc, "Teilnehmende", input, PART_COLUMNS, toRows.part(input.participants), 1, font, fontBold);
  }

  await drawSummaryPage(pdfDoc, input, font, fontBold);
  drawCertificatePage(pdfDoc, input, font, fontBold);

  return await pdfDoc.save();
}
