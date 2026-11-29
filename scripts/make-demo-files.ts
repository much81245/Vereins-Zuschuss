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

  // Maßnahme-Demo: 16 MSJ + 6 KJR + 4 lizenzierte Betreuende (alle aus seed-demo.ts)
  const EVENT_DEMO_ROWS = [
    ["Nr.", "Vorname", "Nachname", "Geburtsdatum", "Straße/Nr.", "PLZ", "Wohnort", "Rolle", "JULEICA-Nummer", "Erziehungsberechtigte/r", "Einwilligung", "E-Mail"],
    ["1", "Mia", "Huber", "12.03.2014", "Leopoldstraße 41", "80802", "München", "Teilnehmer", "", "Andrea Huber", "ja", "andrea.huber@demo-mail.de"],
    ["2", "Ben", "Wagner", "05.07.2013", "Rosenheimer Str. 112", "81669", "München", "Teilnehmer", "", "Thomas Wagner", "ja", "thomas.wagner@demo-mail.de"],
    ["3", "Emma", "Bauer", "22.01.2015", "Fraunhoferstraße 8", "80469", "München", "Teilnehmer", "", "Julia Bauer", "ja", ""],
    ["4", "Paul", "Schmid", "30.11.2012", "Dachauer Str. 200", "80637", "München", "Teilnehmer", "", "Stefan Schmid", "ja", "stefan.schmid@demo-mail.de"],
    ["5", "Lea", "Maier", "18.09.2014", "Belgradstraße 15", "80796", "München", "Teilnehmer", "", "Katrin Maier", "ja", "katrin.maier@demo-mail.de"],
    ["6", "Jonas", "Fischer", "02.02.2013", "Lindwurmstraße 77", "80337", "München", "Teilnehmer", "", "Markus Fischer", "ja", ""],
    ["7", "Sophie", "Weber", "27.05.2016", "Wasserburger Landstr. 3", "81825", "München", "Teilnehmer", "", "Nina Weber", "ja", "nina.weber@demo-mail.de"],
    ["8", "Luis", "Gruber", "09.08.2012", "Ottobrunner Str. 60", "81737", "München", "Teilnehmer", "", "Peter Gruber", "ja", "peter.gruber@demo-mail.de"],
    ["9", "Hannah", "Hofmann", "01.12.2015", "Schleißheimer Str. 300", "80809", "München", "Teilnehmer", "", "Eva Hofmann", "ja", ""],
    ["10", "Felix", "Koch", "14.04.2014", "Fürstenrieder Str. 155", "81377", "München", "Teilnehmer", "", "Daniel Koch", "ja", "daniel.koch@demo-mail.de"],
    ["11", "Lina", "Richter", "03.10.2013", "Kistlerhofstraße 70", "81379", "München", "Teilnehmer", "", "Sandra Richter", "ja", "sandra.richter@demo-mail.de"],
    ["12", "Marie", "Schwarz", "16.08.2016", "Tegernseer Landstr. 210", "81549", "München", "Teilnehmer", "", "Lisa Schwarz", "ja", "lisa.schwarz@demo-mail.de"],
    ["13", "Mila", "Lehmann", "10.10.2016", "Elisabethstraße 18", "80796", "München", "Teilnehmer", "", "Heike Lehmann", "nein", "heike.lehmann@demo-mail.de"],
    ["14", "Moritz", "Keller", "17.04.2015", "Thalkirchner Str. 84", "80337", "München", "Teilnehmer", "", "", "nein", "eltern.keller@demo-mail.de"],
    ["15", "Ella", "Braun", "29.03.2015", "Implerstraße 22", "81371", "München", "Teilnehmer", "", "", "nein", ""],
    ["16", "Theo", "Werner", "02.09.2015", "Gotthardstraße 46", "80686", "München", "Teilnehmer", "", "", "nein", ""],
    ["17", "Noah", "Wolf", "21.06.2015", "Hauptstraße 5", "82008", "Unterhaching", "Teilnehmer", "", "Michael Wolf", "ja", "michael.wolf@demo-mail.de"],
    ["18", "Clara", "Schröder", "08.02.2014", "Bahnhofstraße 12", "85540", "Haar", "Teilnehmer", "", "Anja Schröder", "ja", ""],
    ["19", "Elias", "Neumann", "24.12.2012", "Münchner Str. 30", "85737", "Ismaning", "Teilnehmer", "", "Frank Neumann", "ja", "frank.neumann@demo-mail.de"],
    ["20", "Matteo", "Baumann", "14.08.2014", "Rathausstraße 9", "82031", "Grünwald", "Teilnehmer", "", "Sandra Baumann", "ja", "sandra.baumann@demo-mail.de"],
    ["21", "Lina", "Sommer", "09.05.2015", "Rosenheimer Landstr. 42", "85521", "Ottobrunn", "Teilnehmer", "", "Tobias Sommer", "ja", "tobias.sommer@demo-mail.de"],
    ["22", "Jakob", "Albrecht", "27.11.2013", "Freisinger Landstr. 18", "85748", "Garching", "Teilnehmer", "", "Meike Albrecht", "ja", ""],
    ["23", "Tom", "Berger", "03.04.1998", "Schwanthalerstraße 50", "80336", "München", "Betreuer", "MSJ-2024-0815", "", "", "tom.berger@demo-verein.de"],
    ["24", "Laura", "König", "14.09.2001", "Kapuzinerstraße 9", "80337", "München", "Betreuer", "MSJ-2023-4711", "", "", ""],
    ["25", "Katrin", "Lindner", "20.11.1996", "Sendlinger Str. 33", "80331", "München", "Betreuer", "BLSV-UEB-1920", "", "", "katrin.lindner@demo-verein.de"],
    ["26", "Markus", "Steiner", "08.02.1994", "Giesinger Bahnhofpl. 4", "81539", "München", "Betreuer", "BLSV-TRC-3310", "", "", ""],
  ];
  const wbEvent = new ExcelJS.Workbook();
  const wsEvent = wbEvent.addWorksheet("Teilnehmer Maßnahme");
  for (const r of EVENT_DEMO_ROWS) wsEvent.addRow(r);
  wsEvent.getRow(1).font = { bold: true };
  wsEvent.columns.forEach((c) => (c.width = 18));
  await wbEvent.xlsx.writeFile(path.join(out, "massnahme-teilnehmerliste-demo.xlsx"));

  console.log("✔ Beispieldateien in public/demo/ erzeugt");
}

main();
