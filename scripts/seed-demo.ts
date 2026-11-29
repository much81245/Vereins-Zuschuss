// scripts/seed-demo.ts
// Legt einen vollständigen Demo-Verein an (idempotent – bestehende Demo-Daten werden ersetzt).
//
//   npm run seed
//
// Zugänge:
//   Vereins-Admin:   admin@demo-verein.de   / demo1234
//   Übungsleiterin:  trainer@demo-verein.de / demo1234
//   Einladungscode:  ZV-DEMO26

import "dotenv/config";
import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { db } from "../src/prisma/db";
import { computeSignatureHash } from "../src/lib/crypto/signatureHash";
import { encryptField, sha256Hex } from "../src/lib/crypto/fieldEncryption";
import { detectMunicipalityType } from "../src/lib/subsidy/municipalityDetector";
import { FUNDING_PROGRAMS } from "../src/lib/subsidy/programs";
import { fakeStrokes, strokesToPngDataUrl } from "./lib/signaturePng";

const INVITE = "ZV-DEMO26";

// [Vorname, Nachname, Geburtsdatum, Straße, PLZ, Ort, Erziehungsberechtigte/r?, E-Mail?, EinwilligungErteilt?]
const KIDS: Array<[string, string, string, string, string, string, string?, string?, boolean?]> = [
  ["Mia", "Huber", "2014-03-12", "Leopoldstraße 41", "80802", "München", "Andrea Huber", "andrea.huber@demo-mail.de", true],
  ["Ben", "Wagner", "2013-07-05", "Rosenheimer Str. 112", "81669", "München", "Thomas Wagner", "thomas.wagner@demo-mail.de", true],
  ["Emma", "Bauer", "2015-01-22", "Fraunhoferstraße 8", "80469", "München", "Julia Bauer", undefined, true],
  ["Paul", "Schmid", "2012-11-30", "Dachauer Str. 200", "80637", "München", "Stefan Schmid", "stefan.schmid@demo-mail.de", true],
  ["Lea", "Maier", "2014-09-18", "Belgradstraße 15", "80796", "München", "Katrin Maier", "katrin.maier@demo-mail.de", true],
  ["Jonas", "Fischer", "2013-02-02", "Lindwurmstraße 77", "80337", "München", "Markus Fischer", undefined, true],
  ["Sophie", "Weber", "2016-05-27", "Wasserburger Landstr. 3", "81825", "München", "Nina Weber", "nina.weber@demo-mail.de", true],
  ["Luis", "Gruber", "2012-08-09", "Ottobrunner Str. 60", "81737", "München", "Peter Gruber", "peter.gruber@demo-mail.de", true],
  ["Hannah", "Hofmann", "2015-12-01", "Schleißheimer Str. 300", "80809", "München", "Eva Hofmann", undefined, true],
  ["Felix", "Koch", "2014-04-14", "Fürstenrieder Str. 155", "81377", "München", "Daniel Koch", "daniel.koch@demo-mail.de", true],
  ["Lina", "Richter", "2013-10-03", "Kistlerhofstraße 70", "81379", "München", "Sandra Richter", "sandra.richter@demo-mail.de", true],
  ["Noah", "Wolf", "2015-06-21", "Hauptstraße 5", "82008", "Unterhaching", "Michael Wolf", "michael.wolf@demo-mail.de", true],
  ["Clara", "Schröder", "2014-02-08", "Bahnhofstraße 12", "85540", "Haar", "Anja Schröder", undefined, true],
  ["Elias", "Neumann", "2012-12-24", "Münchner Str. 30", "85737", "Ismaning", "Frank Neumann", "frank.neumann@demo-mail.de", true],
  ["Marie", "Schwarz", "2016-08-16", "Tegernseer Landstr. 210", "81549", "München", "Lisa Schwarz", "lisa.schwarz@demo-mail.de", true],
  ["Leon", "Zimmermann", "2013-05-11", "Arnulfstraße 99", "80634", "München", "Jan Zimmermann", undefined, true],
  ["Ella", "Braun", "2015-03-29", "Implerstraße 22", "81371", "München", undefined, undefined, false],
  ["Finn", "Krüger", "2014-11-07", "Agnes-Bernauer-Str. 80", "80687", "München", "Sven Krüger", "sven.krueger@demo-mail.de", true],
  ["Ida", "Hartmann", "2013-01-19", "Sonnenstraße 4", "83022", "Rosenheim", "Petra Hartmann", "petra.hartmann@demo-mail.de", true],
  ["Anton", "Lang", "2012-06-25", "Pasinger Bahnhofsplatz 1", "81241", "München", "Uwe Lang", undefined, true],
  ["Mila", "Lehmann", "2016-10-10", "Elisabethstraße 18", "80796", "München", "Heike Lehmann", "heike.lehmann@demo-mail.de", false],
  ["Theo", "Werner", "2015-09-02", "Gotthardstraße 46", "80686", "München", undefined, undefined, false],
  ["Moritz", "Keller", "2015-04-17", "Thalkirchner Str. 84", "80337", "München", undefined, "eltern.keller@demo-mail.de", false],
  ["Nora", "Beck", "2016-01-29", "Nymphenburger Str. 52", "80335", "München", undefined, "familienpost.beck@demo-mail.de", false],
  ["Tabea", "Lorenz", "2014-07-11", "Brienner Str. 44", "80333", "München", undefined, "lorenz.eltern@demo-mail.de", false],
  ["Oskar", "Seidel", "2013-11-15", "Perlacher Str. 90", "81539", "München", undefined, undefined, false],
  ["Leni", "Vogel", "2014-06-03", "Kirchenstraße 14", "81675", "München", "Beate Vogel", "beate.vogel@demo-mail.de", true],
  ["Julian", "Kraus", "2013-03-22", "Landshuter Allee 68", "80637", "München", "Martin Kraus", undefined, true],
  ["Matteo", "Baumann", "2014-08-14", "Rathausstraße 9", "82031", "Grünwald", "Sandra Baumann", "sandra.baumann@demo-mail.de", true],
  ["Lina", "Sommer", "2015-05-09", "Rosenheimer Landstr. 42", "85521", "Ottobrunn", "Tobias Sommer", "tobias.sommer@demo-mail.de", true],
  ["Jakob", "Albrecht", "2013-11-27", "Freisinger Landstr. 18", "85748", "Garching", "Meike Albrecht", undefined, true],
];

const SUPERVISORS: Array<[string, string, string, string, string, string, string, string?]> = [
  ["Tom", "Berger", "1998-04-03", "Schwanthalerstraße 50", "80336", "München", "MSJ-2024-0815", "tom.berger@demo-verein.de"],
  ["Laura", "König", "2001-09-14", "Kapuzinerstraße 9", "80337", "München", "MSJ-2023-4711", undefined],
  ["Katrin", "Lindner", "1996-11-20", "Sendlinger Str. 33", "80331", "München", "BLSV-UEB-1920", "katrin.lindner@demo-verein.de"],
  ["Markus", "Steiner", "1994-02-08", "Giesinger Bahnhofpl. 4", "81539", "München", "BLSV-TRC-3310", undefined],
];

const EXTRA_ADULTS: Array<[string, string, string, string, string, string, string?]> = [
  ["Gabriel", "Much", "2004-05-02", "Bergsonstraße 7a", "81245", "München", "much@hm.edu"],
];

function ymd(d: Date) {
  return d.toISOString().split("T")[0]!;
}
function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
}

async function main() {
  const old = await db.orm.public.Club.where({ inviteCode: INVITE }).first();
  if (old) {
    await db.orm.public.AuditLog.where({ clubId: old.id }).deleteAll();
    // Anwesenheiten zuerst (Teilnehmer-FK ohne Cascade)
    const evs = await db.orm.public.Event.where({ clubId: old.id }).select("id").all();
    for (const e of evs) await db.orm.public.DailyAttendance.where({ eventId: e.id }).deleteAll();
    await db.orm.public.Club.where({ id: old.id }).delete();
    console.log("Bestehenden Demo-Verein entfernt.");
  }

  const club = await db.orm.public.Club.create({
    name: "TSV Sonnenschein München e.V.",
    shortName: "TSV SoS",
    registrationNo: "BLSV-DEMO-2026",
    street: "Sportparkstraße 12",
    zip: "80939",
    city: "München",
    email: "jugend@tsv-sonnenschein.example",
    phone: "089 1234567",
    inviteCode: INVITE,
  });

  const pw = await bcrypt.hash("demo1234", 12);
  for (const email of ["admin@demo-verein.de", "trainer@demo-verein.de"]) {
    const u = await db.orm.public.User.where({ email }).first();
    if (u) await db.orm.public.User.where({ id: u.id }).delete();
  }
  const admin = await db.orm.public.User.create({
    email: "admin@demo-verein.de",
    name: "Sabine Vorstand",
    passwordHash: pw,
    role: "CLUB_ADMIN",
    isActive: true,
    clubId: club.id,
  });
  const trainer = await db.orm.public.User.create({
    email: "trainer@demo-verein.de",
    name: "Tom Berger",
    passwordHash: pw,
    role: "TRAINER",
    isActive: true,
    clubId: club.id,
  });

  const kidIds: string[] = [];
  for (const [, [firstName, lastName, dob, street, zip, city, guardian, email, consentOk]] of KIDS.entries()) {
    const p = await db.orm.public.Participant.create({
      firstName,
      lastName,
      fullNameSearch: `${firstName} ${lastName}`.toLowerCase(),
      dateOfBirth: dob,
      street,
      zip,
      city,
      email: email ?? null,
      municipalityType: detectMunicipalityType(zip),
      clubId: club.id,
    });
    kidIds.push(p.id);
    const granted = Boolean(guardian) && consentOk !== false;
    const now = new Date();
    await db.orm.public.ParticipantConsent.create({
      participantId: p.id,
      status: granted ? "GRANTED" : "PENDING",
      guardianName: guardian ?? null,
      consentDate: granted ? now : null,
      consentHash: granted
        ? createHash("sha256").update(`MSJ-CONSENT-V1|${p.id}|${guardian}|${now.toISOString()}`).digest("hex")
        : null,
    });
  }

  const supIds: string[] = [];
  for (const [firstName, lastName, dob, street, zip, city, juleica, email] of SUPERVISORS) {
    const p = await db.orm.public.Participant.create({
      firstName,
      lastName,
      fullNameSearch: `${firstName} ${lastName}`.toLowerCase(),
      dateOfBirth: dob,
      street,
      zip,
      city,
      email: email ?? null,
      municipalityType: detectMunicipalityType(zip),
      clubId: club.id,
    });
    await db.orm.public.License.create({
      participantId: p.id,
      type: "JULEICA",
      licenseNumber: juleica,
      issuedAt: "2024-03-01",
      expiresAt: "2027-03-01",
      isActive: true,
    });
    supIds.push(p.id);
  }

  for (const [firstName, lastName, dob, street, zip, city, email] of EXTRA_ADULTS) {
    await db.orm.public.Participant.create({
      firstName,
      lastName,
      fullNameSearch: `${firstName} ${lastName}`.toLowerCase(),
      dateOfBirth: dob,
      street,
      zip,
      city,
      email: email ?? null,
      municipalityType: detectMunicipalityType(zip),
      clubId: club.id,
    });
  }

  const msj = FUNDING_PROGRAMS.MSJ;

  const today = ymd(new Date());
  const campStart = addDays(today, -21);
  const campEnd = addDays(today, -17);

  // ── Maßnahme 1: abgeschlossene Freizeit, vollständig unterschrieben ──
  const camp = await db.orm.public.Event.create({
    title: "Sommer-Zeltlager am Ammersee",
    description: "Fünftägiges Zeltlager mit Teamspielen, Naturerkundung und Lagerfeuer.",
    eventType: "OVERNIGHT_CAMP",
    fundingBody: "MSJ",
    startDate: campStart,
    endDate: campEnd,
    overnightCount: 4,
    durationHours: null,
    location: "Jugendzeltplatz Utting am Ammersee",
    clubId: club.id,
    managerId: trainer.id,
    submissionDeadline: new Date(`${addDays(campEnd, 42)}T12:00:00Z`),
    calculatedTotal: "0.00",
    participantCount: 0,
    supervisorCount: 0,
  });

  // ── Maßnahme 2: laufender Spieletag (heute), noch ohne Unterschriften ──
  const day = await db.orm.public.Event.create({
    title: "Ferien-Spieletag & Teamchallenge",
    description: "Drei Tage Spiel, Sport und Kreativ-Workshops in den Herbstferien.",
    eventType: "DAY_CAMP",
    fundingBody: "MSJ",
    startDate: addDays(today, -1),
    endDate: addDays(today, 1),
    durationHours: 6,
    overnightCount: null,
    location: "Vereinsheim TSV Sonnenschein",
    clubId: club.id,
    managerId: admin.id,
    submissionDeadline: new Date(`${addDays(today, 43)}T12:00:00Z`),
    calculatedTotal: "0.00",
    participantCount: 0,
    supervisorCount: 0,
  });

  const campKids = kidIds.slice(0, 18);
  let previousHash: string | null = null;
  let signedAt = new Date(`${campStart}T08:00:00Z`).getTime();
  const allPeople = [
    ...supIds.map((id) => ({ id, role: "SUPERVISOR" as const })),
    ...campKids.map((id) => ({ id, role: "PARTICIPANT" as const })),
  ];
  const names = new Map<string, string>();
  for (const k of [...KIDS, ...SUPERVISORS].entries()) names.set([...kidIds, ...supIds][k[0]]!, `${k[1][0]} ${k[1][1]}`);

  let total = 0;
  for (const person of allPeople) {
    const rate = person.role === "PARTICIPANT" ? msj.rates.overnight.toFixed(2) : "0.00";
    const att = await db.orm.public.DailyAttendance.create({
      eventId: camp.id,
      participantId: person.id,
      participantType: person.role,
      date: campStart,
      isPresent: true,
      subsidyRate: rate,
      subsidyEligible: person.role === "PARTICIPANT",
      recordedById: trainer.id,
    });
    const strokes = fakeStrokes(names.get(person.id) ?? "Demo");
    const png = strokesToPngDataUrl(strokes);
    signedAt += 47_000;
    const ts = new Date(signedAt).toISOString();
    const { signatureHash, strokeDataHash } = computeSignatureHash({
      eventId: camp.id,
      participantId: person.id,
      eventDate: campStart,
      ntpTimestamp: ts,
      strokeData: strokes,
      previousHash,
    });
    await db.orm.public.SignatureRecord.create({
      attendanceId: att.id,
      signatureHash,
      strokeDataHash,
      signedAt: new Date(ts),
      strokeCount: strokes.length,
      avgStrokeSpeed: 0.4,
      deviceHint: "Demo-Tablet",
      ipHash: null,
      uaHash: null,
      previousHash,
      imageCipher: encryptField(png),
      imageHash: sha256Hex(png),
    });
    previousHash = signatureHash;
    if (person.role === "PARTICIPANT") total += 4 * msj.rates.overnight;
  }
  await db.orm.public.Event.where({ id: camp.id }).update({
    calculatedTotal: total.toFixed(2),
    participantCount: campKids.length,
    supervisorCount: supIds.length,
  });

  // Spieletag: alle Kinder + 2 Betreuende für alle 3 Tage eingetragen, unsigniert
  const dayKids = kidIds.slice(0, 16);
  const daySups = supIds.slice(0, 2);
  let dayTotal = 0;
  for (const d of [addDays(today, -1), today, addDays(today, 1)]) {
    for (const id of daySups) {
      await db.orm.public.DailyAttendance.create({
        eventId: day.id,
        participantId: id,
        participantType: "SUPERVISOR",
        date: d,
        isPresent: false,
        subsidyRate: "0.00",
        subsidyEligible: false,
        recordedById: admin.id,
      });
    }
    for (const id of dayKids) {
      await db.orm.public.DailyAttendance.create({
        eventId: day.id,
        participantId: id,
        participantType: "PARTICIPANT",
        date: d,
        isPresent: false,
        subsidyRate: msj.rates.dayCamp.toFixed(2),
        subsidyEligible: true,
        recordedById: admin.id,
      });
      dayTotal += msj.rates.dayCamp;
    }
  }
  await db.orm.public.Event.where({ id: day.id }).update({
    calculatedTotal: dayTotal.toFixed(2),
    participantCount: dayKids.length,
    supervisorCount: daySups.length,
  });

  console.log("✔ Demo-Verein angelegt:", club.name);
  console.log("  Vereins-Admin:  admin@demo-verein.de / demo1234");
  console.log("  Übungsleiter:   trainer@demo-verein.de / demo1234");
  console.log("  Einladungscode:", INVITE);
  await db.close?.();
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
