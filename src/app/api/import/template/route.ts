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
  wb.creator = "Fördy";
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
  const sampleRows = [
    { firstName: "Mia", lastName: "Huber", dob: "12.03.2014", street: "Leopoldstraße 41", zip: "80802", city: "München", role: "Teilnehmer", guardian: "Andrea Huber", consent: "ja", email: "andrea.huber@demo-mail.de" },
    { firstName: "Ben", lastName: "Wagner", dob: "05.07.2013", street: "Rosenheimer Str. 112", zip: "81669", city: "München", role: "Teilnehmer", guardian: "Thomas Wagner", consent: "ja", email: "thomas.wagner@demo-mail.de" },
    { firstName: "Emma", lastName: "Bauer", dob: "22.01.2015", street: "Fraunhoferstraße 8", zip: "80469", city: "München", role: "Teilnehmer", guardian: "Julia Bauer", consent: "ja" },
    { firstName: "Paul", lastName: "Schmid", dob: "30.11.2012", street: "Dachauer Str. 200", zip: "80637", city: "München", role: "Teilnehmer", guardian: "Stefan Schmid", consent: "ja", email: "stefan.schmid@demo-mail.de" },
    { firstName: "Lea", lastName: "Maier", dob: "18.09.2014", street: "Belgradstraße 15", zip: "80796", city: "München", role: "Teilnehmer", guardian: "Katrin Maier", consent: "ja", email: "katrin.maier@demo-mail.de" },
    { firstName: "Noah", lastName: "Wolf", dob: "21.06.2015", street: "Hauptstraße 5", zip: "82008", city: "Unterhaching", role: "Teilnehmer", guardian: "Michael Wolf", consent: "ja", email: "michael.wolf@demo-mail.de" },
    { firstName: "Mila", lastName: "Lehmann", dob: "10.10.2016", street: "Elisabethstraße 18", zip: "80796", city: "München", role: "Teilnehmer", guardian: "Heike Lehmann", consent: "nein", email: "heike.lehmann@demo-mail.de" },
    { firstName: "Moritz", lastName: "Keller", dob: "17.04.2015", street: "Thalkirchner Str. 84", zip: "80337", city: "München", role: "Teilnehmer", consent: "nein", email: "eltern.keller@demo-mail.de" },
    { firstName: "Ella", lastName: "Braun", dob: "29.03.2015", street: "Implerstraße 22", zip: "81371", city: "München", role: "Teilnehmer", consent: "nein" },
    { firstName: "Theo", lastName: "Werner", dob: "02.09.2015", street: "Gotthardstraße 46", zip: "80686", city: "München", role: "Teilnehmer", consent: "nein" },
    { firstName: "Tom", lastName: "Berger", dob: "03.04.1998", street: "Schwanthalerstraße 50", zip: "80336", city: "München", role: "Betreuer", juleica: "MSJ-2024-0815", email: "tom.berger@demo-verein.de" },
    { firstName: "Laura", lastName: "König", dob: "14.09.2001", street: "Kapuzinerstraße 9", zip: "80337", city: "München", role: "Betreuer", juleica: "MSJ-2023-4711" },
  ];
  for (const row of sampleRows) ws.addRow(row);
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
