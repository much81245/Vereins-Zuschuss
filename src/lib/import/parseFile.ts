// src/lib/import/parseFile.ts
// Browser-seitiges Auslesen von Teilnehmerlisten. Die Rohdatei verlässt dabei nie
// das Gerät (Datenminimierung, Art. 5 Abs. 1 lit. c DSGVO) – an den Server gehen
// nur die geprüften und bestätigten Datensätze.
//
//   • Excel (.xlsx)            → exceljs
//   • CSV / TXT                → papaparse
//   • PDF mit Textebene        → pdf.js
//   • Gescannte PDF / Fotos    → Tesseract OCR (deutsch)

"use client";

import { guessField, looksLikeHeader, textToTable, type ImportField } from "@/lib/import/columns";

export interface ParsedTable {
  source: "excel" | "csv" | "pdf" | "ocr";
  fileName: string;
  headers: string[];
  rows: string[][];
  mapping: ImportField[];
  note?: string;
}

export type ProgressFn = (message: string, ratio?: number) => void;

function cellToString(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    const d = v;
    return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;
  }
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: Array<{ text: string }> };
    if (o.richText) return o.richText.map((r) => r.text).join("");
    if (o.text) return String(o.text);
    if (o.result !== undefined) return cellToString(o.result);
  }
  return String(v).trim();
}

function tableFromMatrix(matrix: string[][], source: ParsedTable["source"], fileName: string): ParsedTable {
  const rows = matrix.filter((r) => r.some((c) => c.trim() !== ""));
  let headerIdx = rows.findIndex((r, i) => i < 15 && looksLikeHeader(r));
  if (headerIdx < 0) headerIdx = -1;
  const headers =
    headerIdx >= 0 ? rows[headerIdx]!.map((h) => h.trim()) : (rows[0] ?? []).map((_, i) => `Spalte ${i + 1}`);
  const body = rows.slice(headerIdx + 1);
  return {
    source,
    fileName,
    headers,
    rows: body,
    mapping: headers.map(guessField),
    note: headerIdx < 0 ? "Keine Kopfzeile erkannt – bitte Spalten unten zuordnen." : undefined,
  };
}

async function parseExcel(file: File): Promise<ParsedTable> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  // Erstes Blatt mit Inhalt verwenden
  const sheet = wb.worksheets.find((ws) => ws.actualRowCount > 0) ?? wb.worksheets[0];
  if (!sheet) throw new Error("Die Excel-Datei enthält keine Tabelle.");
  const matrix: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values as unknown[];
    matrix.push(values.slice(1).map(cellToString));
  });
  return tableFromMatrix(matrix, "excel", file.name);
}

async function parseCsv(file: File): Promise<ParsedTable> {
  const Papa = (await import("papaparse")).default;
  let text = await file.text();
  if (text.includes("�")) {
    // Excel-CSV unter Windows ist oft Windows-1252 kodiert
    text = new TextDecoder("windows-1252").decode(await file.arrayBuffer());
  }
  const res = Papa.parse<string[]>(text, { skipEmptyLines: true, delimitersToGuess: [";", ",", "\t", "|"] });
  return tableFromMatrix(res.data.map((r) => r.map((c) => String(c ?? ""))), "csv", file.name);
}

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();
  return pdfjs;
}

async function ocrImages(
  images: Array<HTMLCanvasElement | File>,
  progress: ProgressFn
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  progress("OCR-Engine wird geladen (einmalig, ca. 10 MB)…", 0.05);
  const worker = await createWorker("deu", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") progress("Texterkennung läuft…", m.progress);
    },
  });
  let text = "";
  try {
    for (let i = 0; i < images.length; i++) {
      progress(`Seite ${i + 1}/${images.length} wird erkannt…`);
      const { data } = await worker.recognize(images[i]!);
      text += data.text + "\n";
    }
  } finally {
    await worker.terminate();
  }
  return text;
}

async function parsePdf(file: File, progress: ProgressFn): Promise<ParsedTable> {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  progress(`PDF mit ${doc.numPages} Seite(n) wird gelesen…`, 0.1);

  // 1. Textebene zeilenweise rekonstruieren (Items nach y gruppieren, Spalten über x-Abstand)
  let fullText = "";
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const lines = new Map<number, Array<{ x: number; str: string; w: number }>>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]! / 3) * 3;
      const arr = lines.get(y) ?? [];
      arr.push({ x: item.transform[4]!, str: item.str, w: item.width });
      lines.set(y, arr);
    }
    const sorted = Array.from(lines.entries()).sort((a, b) => b[0] - a[0]);
    for (const [, items] of sorted) {
      items.sort((a, b) => a.x - b.x);
      let line = "";
      let lastEnd = -1;
      for (const it of items) {
        if (lastEnd >= 0) line += it.x - lastEnd > 12 ? "\t" : it.x - lastEnd > 1.5 ? " " : "";
        line += it.str;
        lastEnd = it.x + it.w;
      }
      fullText += line + "\n";
    }
  }

  if (fullText.replace(/\s/g, "").length > 40) {
    const t = textToTable(fullText);
    return { source: "pdf", fileName: file.name, ...t };
  }

  // 2. Keine Textebene → Seiten rendern und OCR
  progress("Keine Textebene gefunden – starte OCR…", 0.15);
  const canvases: HTMLCanvasElement[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale: 2.2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
    canvases.push(canvas);
  }
  const text = await ocrImages(canvases, progress);
  const t = textToTable(text);
  return {
    source: "ocr",
    fileName: file.name,
    ...t,
    note: "Per OCR erkannt – bitte alle Werte sorgfältig prüfen und korrigieren.",
  };
}

export async function parseImportFile(file: File, progress: ProgressFn = () => {}): Promise<ParsedTable> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
    progress("Excel-Datei wird gelesen…");
    return parseExcel(file);
  }
  if (name.endsWith(".xls")) {
    throw new Error("Das alte Excel-Format (.xls) wird nicht unterstützt – bitte als .xlsx oder .csv speichern.");
  }
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") {
    progress("CSV-Datei wird gelesen…");
    return parseCsv(file);
  }
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    return parsePdf(file, progress);
  }
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|tiff?)$/.test(name)) {
    const text = await ocrImages([file], progress);
    const t = textToTable(text);
    return {
      source: "ocr",
      fileName: file.name,
      ...t,
      note: "Per OCR aus Foto erkannt – bitte alle Werte sorgfältig prüfen und korrigieren.",
    };
  }
  throw new Error("Dateityp nicht unterstützt. Erlaubt: Excel (.xlsx), CSV, PDF oder Foto (JPG/PNG).");
}
