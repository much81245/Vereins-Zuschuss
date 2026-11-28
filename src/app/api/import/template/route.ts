// src/app/api/import/template/route.ts
// Excel-Vorlage für Teilnehmerlisten (mit Beispielzeile und Datenvalidierung)

import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Vereins-Zuschuss-App";
  const ws = wb.addWorksheet("Teilnehmende");
  ws.columns = [
    { header: "Vorname", key: "firstName", width: 16 },
    { header: "Nachname", key: "lastName", width: 18 },
    { header: "Geburtsdatum", key: "dob", width: 14 },
    { header: "Straße/Nr.", key: "street", width: 26 },
    { header: "PLZ", key: "zip", width: 8 },
    { header: "Wohnort", key: "city", width: 18 },
    { header: "Rolle", key: "role", width: 14 },
    { header: "JULEICA-Nummer", key: "juleica", width: 16 },
    { header: "Erziehungsberechtigte/r", key: "guardian", width: 24 },
    { header: "Einwilligung", key: "consent", width: 12 },
    { header: "Telefon", key: "phone", width: 16 },
    { header: "E-Mail", key: "email", width: 24 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  ws.addRow({
    firstName: "Lena",
    lastName: "Beispiel",
    dob: "14.03.2014",
    street: "Musterstraße 12",
    zip: "80331",
    city: "München",
    role: "Teilnehmer",
    guardian: "Maria Beispiel",
    consent: "ja",
  });
  for (let r = 2; r <= 200; r++) {
    ws.getCell(`G${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"Teilnehmer,Betreuer"'],
    };
    ws.getCell(`J${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"ja,nein"'],
    };
  }
  ws.views = [{ state: "frozen", ySplit: 1 }];

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Teilnehmerliste_Vorlage.xlsx"',
    },
  });
}
