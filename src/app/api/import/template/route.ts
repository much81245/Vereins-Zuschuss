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
    // 16 Teilnehmende aus der Stadt München (MSJ)
    { firstName: "Mia", lastName: "Huber", dob: "12.03.2014", street: "Leopoldstraße 41", zip: "80802", city: "München", role: "Teilnehmer", guardian: "Andrea Huber", consent: "ja", email: "andrea.huber@demo-mail.de" },
    { firstName: "Ben", lastName: "Wagner", dob: "05.07.2013", street: "Rosenheimer Str. 112", zip: "81669", city: "München", role: "Teilnehmer", guardian: "Thomas Wagner", consent: "ja", email: "thomas.wagner@demo-mail.de" },
    { firstName: "Emma", lastName: "Bauer", dob: "22.01.2015", street: "Fraunhoferstraße 8", zip: "80469", city: "München", role: "Teilnehmer", guardian: "Julia Bauer", consent: "ja" },
    { firstName: "Paul", lastName: "Schmid", dob: "30.11.2012", street: "Dachauer Str. 200", zip: "80637", city: "München", role: "Teilnehmer", guardian: "Stefan Schmid", consent: "ja", email: "stefan.schmid@demo-mail.de" },
    { firstName: "Lea", lastName: "Maier", dob: "18.09.2014", street: "Belgradstraße 15", zip: "80796", city: "München", role: "Teilnehmer", guardian: "Katrin Maier", consent: "ja", email: "katrin.maier@demo-mail.de" },
    { firstName: "Jonas", lastName: "Fischer", dob: "02.02.2013", street: "Lindwurmstraße 77", zip: "80337", city: "München", role: "Teilnehmer", guardian: "Markus Fischer", consent: "ja" },
    { firstName: "Sophie", lastName: "Weber", dob: "27.05.2016", street: "Wasserburger Landstr. 3", zip: "81825", city: "München", role: "Teilnehmer", guardian: "Nina Weber", consent: "ja", email: "nina.weber@demo-mail.de" },
    { firstName: "Luis", lastName: "Gruber", dob: "09.08.2012", street: "Ottobrunner Str. 60", zip: "81737", city: "München", role: "Teilnehmer", guardian: "Peter Gruber", consent: "ja", email: "peter.gruber@demo-mail.de" },
    { firstName: "Hannah", lastName: "Hofmann", dob: "01.12.2015", street: "Schleißheimer Str. 300", zip: "80809", city: "München", role: "Teilnehmer", guardian: "Eva Hofmann", consent: "ja" },
    { firstName: "Felix", lastName: "Koch", dob: "14.04.2014", street: "Fürstenrieder Str. 155", zip: "81377", city: "München", role: "Teilnehmer", guardian: "Daniel Koch", consent: "ja", email: "daniel.koch@demo-mail.de" },
    { firstName: "Lina", lastName: "Richter", dob: "03.10.2013", street: "Kistlerhofstraße 70", zip: "81379", city: "München", role: "Teilnehmer", guardian: "Sandra Richter", consent: "ja", email: "sandra.richter@demo-mail.de" },
    { firstName: "Marie", lastName: "Schwarz", dob: "16.08.2016", street: "Tegernseer Landstr. 210", zip: "81549", city: "München", role: "Teilnehmer", guardian: "Lisa Schwarz", consent: "ja", email: "lisa.schwarz@demo-mail.de" },
    { firstName: "Mila", lastName: "Lehmann", dob: "10.10.2016", street: "Elisabethstraße 18", zip: "80796", city: "München", role: "Teilnehmer", guardian: "Heike Lehmann", consent: "nein", email: "heike.lehmann@demo-mail.de" },
    { firstName: "Moritz", lastName: "Keller", dob: "17.04.2015", street: "Thalkirchner Str. 84", zip: "80337", city: "München", role: "Teilnehmer", consent: "nein", email: "eltern.keller@demo-mail.de" },
    { firstName: "Ella", lastName: "Braun", dob: "29.03.2015", street: "Implerstraße 22", zip: "81371", city: "München", role: "Teilnehmer", consent: "nein" },
    { firstName: "Theo", lastName: "Werner", dob: "02.09.2015", street: "Gotthardstraße 46", zip: "80686", city: "München", role: "Teilnehmer", consent: "nein" },
    // 6 Teilnehmende aus dem Landkreis München (KJR)
    { firstName: "Noah", lastName: "Wolf", dob: "21.06.2015", street: "Hauptstraße 5", zip: "82008", city: "Unterhaching", role: "Teilnehmer", guardian: "Michael Wolf", consent: "ja", email: "michael.wolf@demo-mail.de" },
    { firstName: "Clara", lastName: "Schröder", dob: "08.02.2014", street: "Bahnhofstraße 12", zip: "85540", city: "Haar", role: "Teilnehmer", guardian: "Anja Schröder", consent: "ja" },
    { firstName: "Elias", lastName: "Neumann", dob: "24.12.2012", street: "Münchner Str. 30", zip: "85737", city: "Ismaning", role: "Teilnehmer", guardian: "Frank Neumann", consent: "ja", email: "frank.neumann@demo-mail.de" },
    { firstName: "Matteo", lastName: "Baumann", dob: "14.08.2014", street: "Rathausstraße 9", zip: "82031", city: "Grünwald", role: "Teilnehmer", guardian: "Sandra Baumann", consent: "ja", email: "sandra.baumann@demo-mail.de" },
    { firstName: "Lina", lastName: "Sommer", dob: "09.05.2015", street: "Rosenheimer Landstr. 42", zip: "85521", city: "Ottobrunn", role: "Teilnehmer", guardian: "Tobias Sommer", consent: "ja", email: "tobias.sommer@demo-mail.de" },
    { firstName: "Jakob", lastName: "Albrecht", dob: "27.11.2013", street: "Freisinger Landstr. 18", zip: "85748", city: "Garching", role: "Teilnehmer", guardian: "Meike Albrecht", consent: "ja" },
    // 4 lizenzierte Betreuende (ausreichend für 1:15 über alle Listen)
    { firstName: "Tom", lastName: "Berger", dob: "03.04.1998", street: "Schwanthalerstraße 50", zip: "80336", city: "München", role: "Betreuer", juleica: "MSJ-2024-0815", email: "tom.berger@demo-verein.de" },
    { firstName: "Laura", lastName: "König", dob: "14.09.2001", street: "Kapuzinerstraße 9", zip: "80337", city: "München", role: "Betreuer", juleica: "MSJ-2023-4711" },
    { firstName: "Katrin", lastName: "Lindner", dob: "20.11.1996", street: "Sendlinger Str. 33", zip: "80331", city: "München", role: "Betreuer", juleica: "BLSV-UEB-1920", email: "katrin.lindner@demo-verein.de" },
    { firstName: "Markus", lastName: "Steiner", dob: "08.02.1994", street: "Giesinger Bahnhofpl. 4", zip: "81539", city: "München", role: "Betreuer", juleica: "BLSV-TRC-3310" },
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
