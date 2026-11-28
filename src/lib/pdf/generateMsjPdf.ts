// src/lib/pdf/generateMsjPdf.ts
// Generiert das offizielle MSJ-Teilnahmeformular ("Teilnahmeliste für überfachliche Maßnahmen")
// inklusive 1-seitigem Audit-Protokoll ("Certificate of Integrity") als Anhang.
//
// Wenn eine offizielle Vorlage unter `public/templates/msj-teilnahmeliste.pdf` liegt,
// wird diese direkt geladen und befüllt. Andernfalls wird ein layout-identisches
// A4-Querformat-Formular erzeugt.

import fs from "fs";
import path from "path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { IntegrityDetail } from "@/types/signature.types";

export interface PdfSupervisorRow {
  name: string;
  juleicaNumber: string;
  fullAddress: string;
  age: number;
  signatureText: string;
}

export interface PdfParticipantRow {
  name: string;
  street: string;
  zip: string;
  city: string;
  age: number;
  signatureText: string;
}

export interface MsjPdfInput {
  clubName: string;
  eventTitle: string;
  startDateDe: string;
  endDateDe: string;
  fundingBody: string;
  calculatedTotalEur: string;
  supervisors: PdfSupervisorRow[];
  participants: PdfParticipantRow[];
  integrityValid: boolean;
  integrityDetails: IntegrityDetail[];
}

const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

function sanitizeWinAnsi(text: string): string {
  // StandardFonts (Helvetica) unterstützen WinAnsi; Sonderzeichen sicher ersetzen
  return text.replace(/[^\x20-\xFF]/g, " ");
}

function drawTruncated(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  maxWidth: number,
  color = rgb(0.08, 0.1, 0.14)
) {
  let str = sanitizeWinAnsi(text);
  while (str.length > 1 && font.widthOfTextAtSize(str, size) > maxWidth) {
    str = str.slice(0, -1);
  }
  page.drawText(str, { x, y, size, font, color });
}

function fillMsjHeader(
  page: PDFPage,
  input: MsjPdfInput,
  font: PDFFont,
  isTemplate: boolean
) {
  if (isTemplate) {
    // Koordinaten auf der offiziellen MSJ-Vorlage (A4 Querformat: 841.89 x 595.28)
    drawTruncated(page, input.clubName, 75, 520, font, 9.5, 175);
    drawTruncated(page, input.eventTitle, 360, 520, font, 9.5, 210);
    drawTruncated(page, input.startDateDe, 608, 520, font, 9.5, 75);
    drawTruncated(page, input.endDateDe, 718, 520, font, 9.5, 80);
    return;
  }

  // Fallback-Header (layout-identisch zur MSJ-Vorlage)
  page.drawText("Teilnahmeliste für überfachliche Maßnahmen", {
    x: 34,
    y: 545,
    size: 16,
    font,
    color: rgb(0.05, 0.07, 0.12),
  });
  page.drawText("MSJ / BSJ / KJR", {
    x: 720,
    y: 548,
    size: 10,
    font,
    color: rgb(0.55, 0.1, 0.4),
  });

  const headerLine = `Verein: ${input.clubName}    Bez. der Maßnahme: ${input.eventTitle}    Von: ${input.startDateDe}    Bis: ${input.endDateDe}`;
  drawTruncated(page, headerLine, 34, 522, font, 9.5, 770);
  page.drawLine({
    start: { x: 34, y: 517 },
    end: { x: 807, y: 517 },
    thickness: 0.6,
    color: rgb(0.4, 0.4, 0.4),
  });
}

function drawTableGrid(
  page: PDFPage,
  startX: number,
  topY: number,
  rowHeight: number,
  rows: number,
  colWidths: number[],
  headers: string[],
  fontBold: PDFFont
) {
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const headerH = 24;

  // Header-Zeile
  page.drawRectangle({
    x: startX,
    y: topY - headerH,
    width: totalWidth,
    height: headerH,
    borderColor: rgb(0.2, 0.2, 0.2),
    borderWidth: 0.7,
    color: rgb(0.96, 0.97, 0.98),
  });

  let cx = startX;
  for (let i = 0; i < colWidths.length; i++) {
    const w = colWidths[i]!;
    if (i > 0) {
      page.drawLine({
        start: { x: cx, y: topY },
        end: { x: cx, y: topY - headerH - rows * rowHeight },
        thickness: 0.6,
        color: rgb(0.25, 0.25, 0.25),
      });
    }
    drawTruncated(page, headers[i] ?? "", cx + 4, topY - 15, fontBold, 7.8, w - 8);
    cx += w;
  }

  // Daten-Zeilen
  for (let r = 0; r < rows; r++) {
    const yBottom = topY - headerH - (r + 1) * rowHeight;
    page.drawRectangle({
      x: startX,
      y: yBottom,
      width: totalWidth,
      height: rowHeight,
      borderColor: rgb(0.3, 0.3, 0.3),
      borderWidth: 0.6,
    });
  }
}

export async function generateMsjPdf(input: MsjPdfInput): Promise<Uint8Array> {
  const templatePath = path.join(
    process.cwd(),
    "public",
    "templates",
    "msj-teilnahmeliste.pdf"
  );
  const hasTemplate = fs.existsSync(templatePath);

  const pdfDoc = hasTemplate
    ? await PDFDocument.load(fs.readFileSync(templatePath))
    : await PDFDocument.create();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page1: PDFPage;
  let page2: PDFPage;
  let page3: PDFPage;

  if (hasTemplate && pdfDoc.getPageCount() >= 3) {
    page1 = pdfDoc.getPage(0);
    page2 = pdfDoc.getPage(1);
    page3 = pdfDoc.getPage(2);
  } else {
    page1 = pdfDoc.addPage(A4_LANDSCAPE);
    page2 = pdfDoc.addPage(A4_LANDSCAPE);
    page3 = pdfDoc.addPage(A4_LANDSCAPE);
  }

  // Kopfzeilen auf allen 3 Seiten
  fillMsjHeader(page1, input, font, hasTemplate);
  fillMsjHeader(page2, input, font, hasTemplate);
  fillMsjHeader(page3, input, font, hasTemplate);

  // ── SEITE 1: Betreuende (1–10) + Teilnehmende (1–10) ──────────────────
  if (!hasTemplate) {
    page1.drawText("Teilnehmende Betreuungspersonen:", {
      x: 34,
      y: 492,
      size: 10,
      font: fontBold,
      color: rgb(0.55, 0.1, 0.4),
    });
    drawTableGrid(
      page1,
      34,
      485,
      16.5,
      10,
      [28, 175, 115, 275, 45, 135],
      [
        "Nr.",
        "Betreuungsperson (Name)",
        "JULEICA-Nummer*",
        "Vollständige Anschrift",
        "Alter",
        "Unterschrift (Hash)",
      ],
      fontBold
    );

    page1.drawText("Teilnehmende:", {
      x: 34,
      y: 268,
      size: 10,
      font: fontBold,
      color: rgb(0.55, 0.1, 0.4),
    });
    drawTableGrid(
      page1,
      34,
      261,
      16.5,
      10,
      [28, 175, 170, 58, 130, 62, 150],
      [
        "Nr.",
        "Teilnehmende Person",
        "Straße/Nr.",
        "PLZ",
        "Wohnort",
        "Alter",
        "Unterschrift (Hash)",
      ],
      fontBold
    );
  }

  // Betreuende 1–10 einfüllen
  for (let i = 0; i < Math.min(10, input.supervisors.length); i++) {
    const s = input.supervisors[i]!;
    const y = hasTemplate ? 446 - i * 16.3 : 485 - 24 - i * 16.5 - 11.5;
    if (!hasTemplate) drawTruncated(page1, String(i + 1), 40, y, font, 8.5, 20);
    drawTruncated(page1, s.name, 66, y, font, 8.5, 165);
    drawTruncated(page1, s.juleicaNumber, 242, y, font, 8.5, 108);
    drawTruncated(page1, s.fullAddress, 358, y, font, 8.5, 265);
    drawTruncated(page1, String(s.age), 634, y, font, 8.5, 35);
    drawTruncated(page1, s.signatureText, 678, y, font, 7.5, 125, rgb(0.1, 0.4, 0.2));
  }

  // Teilnehmende 1–10 auf Seite 1 einfüllen
  for (let i = 0; i < Math.min(10, input.participants.length); i++) {
    const p = input.participants[i]!;
    const y = hasTemplate ? 216 - i * 16.2 : 261 - 24 - i * 16.5 - 11.5;
    if (!hasTemplate) drawTruncated(page1, String(i + 1), 40, y, font, 8.5, 20);
    drawTruncated(page1, p.name, 66, y, font, 8.5, 165);
    drawTruncated(page1, p.street, 242, y, font, 8.5, 160);
    drawTruncated(page1, p.zip, 412, y, font, 8.5, 48);
    drawTruncated(page1, p.city, 470, y, font, 8.5, 120);
    drawTruncated(page1, String(p.age), 604, y, font, 8.5, 48);
    drawTruncated(page1, p.signatureText, 662, y, font, 7.5, 140, rgb(0.1, 0.4, 0.2));
  }

  // ── SEITE 2: Teilnehmende 11–35 ───────────────────────────────────────
  if (!hasTemplate) {
    drawTableGrid(
      page2,
      34,
      495,
      16.8,
      25,
      [28, 175, 170, 58, 130, 62, 150],
      [
        "Nr.",
        "Teilnehmende Person",
        "Straße/Nr.",
        "PLZ",
        "Wohnort",
        "Alter",
        "Unterschrift (Hash)",
      ],
      fontBold
    );
  }

  for (let i = 10; i < Math.min(35, input.participants.length); i++) {
    const p = input.participants[i]!;
    const idx = i - 10;
    const y = hasTemplate ? 462 - idx * 16.8 : 495 - 24 - idx * 16.8 - 11.5;
    if (!hasTemplate) drawTruncated(page2, String(i + 1), 40, y, font, 8.5, 20);
    drawTruncated(page2, p.name, 66, y, font, 8.5, 165);
    drawTruncated(page2, p.street, 242, y, font, 8.5, 160);
    drawTruncated(page2, p.zip, 412, y, font, 8.5, 48);
    drawTruncated(page2, p.city, 470, y, font, 8.5, 120);
    drawTruncated(page2, String(p.age), 604, y, font, 8.5, 48);
    drawTruncated(page2, p.signatureText, 662, y, font, 7.5, 140, rgb(0.1, 0.4, 0.2));
  }

  // ── SEITE 3: Teilnehmende 36–60 ───────────────────────────────────────
  if (!hasTemplate) {
    drawTableGrid(
      page3,
      34,
      495,
      16.8,
      25,
      [28, 175, 170, 58, 130, 62, 150],
      [
        "Nr.",
        "Teilnehmende Person",
        "Straße/Nr.",
        "PLZ",
        "Wohnort",
        "Alter",
        "Unterschrift (Hash)",
      ],
      fontBold
    );
  }

  for (let i = 35; i < Math.min(60, input.participants.length); i++) {
    const p = input.participants[i]!;
    const idx = i - 35;
    const y = hasTemplate ? 462 - idx * 16.8 : 495 - 24 - idx * 16.8 - 11.5;
    if (!hasTemplate) drawTruncated(page3, String(i + 1), 40, y, font, 8.5, 20);
    drawTruncated(page3, p.name, 66, y, font, 8.5, 165);
    drawTruncated(page3, p.street, 242, y, font, 8.5, 160);
    drawTruncated(page3, p.zip, 412, y, font, 8.5, 48);
    drawTruncated(page3, p.city, 470, y, font, 8.5, 120);
    drawTruncated(page3, String(p.age), 604, y, font, 8.5, 48);
    drawTruncated(page3, p.signatureText, 662, y, font, 7.5, 140, rgb(0.1, 0.4, 0.2));
  }

  // ── ANHANG (Seite 4): Certificate of Integrity ────────────────────────
  const certPage = pdfDoc.addPage(A4_LANDSCAPE);
  certPage.drawText("Certificate of Integrity — Kryptografisches Audit-Protokoll", {
    x: 40,
    y: 545,
    size: 16,
    font: fontBold,
    color: rgb(0.06, 0.12, 0.25),
  });

  certPage.drawText(
    sanitizeWinAnsi(
      `Verein: ${input.clubName}  |  Maßnahme: ${input.eventTitle}  |  Förderträger: ${input.fundingBody}  |  Berechneter Zuschuss: ${input.calculatedTotalEur} EUR`
    ),
    { x: 40, y: 518, size: 9.5, font, color: rgb(0.25, 0.3, 0.38) }
  );

  certPage.drawText(
    sanitizeWinAnsi(
      `Hash-Chain Integritätsstatus: ${
        input.integrityValid ? "VERIFIZIERT (KEINE MANIPULATION)" : "WARNUNG: ABWEICHUNG ERKANNT"
      }  |  Erstellt am: ${new Date().toISOString()}`
    ),
    {
      x: 40,
      y: 496,
      size: 10,
      font: fontBold,
      color: input.integrityValid ? rgb(0.08, 0.48, 0.22) : rgb(0.75, 0.12, 0.12),
    }
  );

  certPage.drawText(
    "Hinweis: Unterschriften werden nicht als wiederverwendbare Bilddatei (PNG) gespeichert, sondern per SHA-256 + Server-NTP-Zeitstempel verkettet.",
    { x: 40, y: 476, size: 8.5, font, color: rgb(0.35, 0.4, 0.48) }
  );

  let cy = 445;
  certPage.drawText("Lfd.", { x: 40, y: cy, size: 8.5, font: fontBold });
  certPage.drawText("Anwesenheits-ID", { x: 80, y: cy, size: 8.5, font: fontBold });
  certPage.drawText("SHA-256 Signatur-Hash (Vorschau)", {
    x: 280,
    y: cy,
    size: 8.5,
    font: fontBold,
  });
  certPage.drawText("Server-NTP Zeitstempel (UTC)", {
    x: 480,
    y: cy,
    size: 8.5,
    font: fontBold,
  });
  certPage.drawText("Status", { x: 700, y: cy, size: 8.5, font: fontBold });

  cy -= 18;
  for (let i = 0; i < Math.min(22, input.integrityDetails.length); i++) {
    const item = input.integrityDetails[i]!;
    certPage.drawText(String(i + 1), { x: 40, y: cy, size: 8, font });
    certPage.drawText(item.attendanceId, { x: 80, y: cy, size: 8, font });
    certPage.drawText(item.hashPreview, { x: 280, y: cy, size: 8, font: fontBold });
    certPage.drawText(item.signedAt, { x: 480, y: cy, size: 8, font });
    certPage.drawText(item.isValid ? "GUELTIG" : "UNGUELTIG", {
      x: 700,
      y: cy,
      size: 8,
      font: fontBold,
      color: item.isValid ? rgb(0.08, 0.48, 0.22) : rgb(0.75, 0.12, 0.12),
    });
    cy -= 16;
  }

  return await pdfDoc.save();
}
