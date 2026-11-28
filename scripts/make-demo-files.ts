// scripts/make-demo-files.ts
// Erzeugt Beispiel-Teilnehmerlisten (Excel, CSV, PDF) unter public/demo/ für die Import-Demo.

import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const ROWS = [
  ["Nr.", "Vorname", "Nachname", "Geburtsdatum", "Straße/Nr.", "PLZ", "Wohnort", "Rolle", "Erziehungsberechtigte/r", "Einwilligung"],
  ["1", "Luisa", "Ostermeier", "04.02.2014", "Nymphenburger Str. 120", "80636", "München", "Teilnehmer", "Gabi Ostermeier", "ja"],
  ["2", "Moritz", "Achatz", "17.09.2013", "Plinganserstraße 30", "81369", "München", "Teilnehmer", "Rainer Achatz", "ja"],
  ["3", "Greta", "Pichler", "23.06.2015", "Truderinger Str. 8", "81677", "München", "Teilnehmer", "Sabine Pichler", "ja"],
  ["4", "Valentin", "Stadler", "11.12.2012", "Ganghoferstraße 66", "80339", "München", "Teilnehmer", "Josef Stadler", "ja"],
  ["5", "Frieda", "Brandl", "30.03.2016", "Bahnhofstraße 2", "82031", "Grünwald", "Teilnehmer", "Martina Brandl", "ja"],
  ["6", "Korbinian", "Moser", "08.08.2014", "Hohenzollernstraße 14", "80801", "München", "Teilnehmer", "", "nein"],
  ["7", "Amelie", "Reiter", "19.01.2013", "Westendstraße 101", "80339", "München", "Teilnehmer", "Claudia Reiter", "ja"],
  ["8", "Jakob", "Eder", "02.05.1999", "Zweibrückenstraße 5", "80331", "München", "Betreuer", "", ""],
];

async function main() {
  const out = path.join(process.cwd(), "public", "demo");
  fs.mkdirSync(out, { recursive: true });

  // Excel
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Anmeldungen Herbstcamp");
  ws.addRow(["Anmeldeliste Herbstcamp 2026 – TSV Sonnenschein"]);
  ws.addRow([]);
  for (const r of ROWS) ws.addRow(r);
  ws.getRow(3).font = { bold: true };
  ws.columns.forEach((c) => (c.width = 18));
  await wb.xlsx.writeFile(path.join(out, "teilnehmerliste-beispiel.xlsx"));

  // CSV (Excel-Export, Semikolon, UTF-8 mit BOM)
  const csv = "﻿" + ROWS.map((r) => r.map((c) => (c.includes(";") ? `"${c}"` : c)).join(";")).join("\r\n");
  fs.writeFileSync(path.join(out, "teilnehmerliste-beispiel.csv"), csv, "utf8");

  // PDF (Tabelle mit Textebene)
  const doc = await PDFDocument.create();
  const page = doc.addPage([841.89, 595.28]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  page.drawText("Anmeldeliste Herbstcamp 2026", { x: 40, y: 550, size: 16, font: bold });
  const cols = [40, 70, 150, 250, 340, 500, 550, 650];
  const pdfRows = ROWS.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7]] as string[]);
  pdfRows.forEach((r, i) => {
    const y = 510 - i * 22;
    r.forEach((cell, c) =>
      page.drawText(cell, { x: cols[c]!, y, size: 10, font: i === 0 ? bold : font, color: rgb(0.1, 0.1, 0.1) })
    );
  });
  fs.writeFileSync(path.join(out, "teilnehmerliste-beispiel.pdf"), await doc.save());
  console.log("✔ Beispieldateien in public/demo/ erzeugt");
}

main();
