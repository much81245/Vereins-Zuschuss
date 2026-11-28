# Fördy — Projektübersicht

## 1. Das Problem

Ehrenamtliche Übungsleiter/innen und Jugendleitungen in Sportvereinen verbringen viel Zeit mit der manuellen Beantragung öffentlicher Fördermittel (z. B. überfachliche Jugendmaßnahmen bei **MSJ**, **KJR München-Land** oder **BSJ**):

- **Hoher Papier- und Koordinationsaufwand:** Teilnehmendendaten (Name, Geburtsdatum, Adresse) müssen aus Excel-Listen oder Anmeldungen in offizielle Antragsformulare übertragen werden.
- **Unterschriften-Chaos:** Auf Freizeiten oder Tagesausflügen müssen Teilnehmende und Betreuende eigenhändig auf Papier unterschreiben. Fehlt eine Unterschrift oder eine Angabe, gibt es für diese Person keinen Zuschuss.
- **Komplexe Förderregeln:** Altersgrenzen (z. B. 6–22 Jahre), Mindestteilnehmerzahl (mind. 5 förderfähige Personen), lizenzierter Betreuungsschlüssel (`1:15` – bei Übernachtungsfreizeiten Pflicht für die gesamte Maßnahme), Übernachtungsgrenzen, 6-Wochen-Einreichungsfrist und Wohnort-Regeln führen schnell zu Kürzungen oder Ablehnungen.
- **Stadt-/Landkreis-Problem:** Wohnen Kinder einer Maßnahme sowohl in der Stadt München (MSJ) als auch im Landkreis München (KJR München-Land), greift nicht automatisch derselbe Fördertopf – bisher mussten Listen mühsam von Hand aufgeteilt werden.
- **DSGVO-Risiken:** Sensible Kinderdaten und U16-Einwilligungen landen oft ungeschützt in lokalen Excel-Dateien oder privaten E-Mails.

---

## 2. Die Lösung

**Fördy** digitalisiert den gesamten Zuschuss-Workflow von der Mitgliederverwaltung bis zum rechtskonform ausgefüllten, versiegelten PDF-Antrag – zugeschnitten auf ehrenamtliche Vereine und ihre Übungsleiter/innen:

1. **Einmal erfassen, per Drag & Drop planen:** Mitgliederstammdaten importiert der Verein per Browser-Parser (Excel, CSV, PDF oder Foto/Scan via OCR) und zieht sie per Drag & Drop in Maßnahmen.
2. **Live-Regelprüfung statt böser Überraschungen:** Während der Planung prüft Fördy automatisch Alter, Wohnort, Mindestteilnehmerzahl, lizenzierten Betreuungsschlüssel (inkl. Hinweis, wie viele Betreuende noch fehlen), U16-Einwilligung und Einreichungsfrist – und trennt *voraussichtlichen* vs. *bereits durch Unterschrift gesicherten* Zuschuss in Euro.
3. **Digitale Unterschriften (vor Ort & per Link):** Teilnehmende unterschreiben direkt auf dem Tablet/Handy („Unterschriften-Runde“ im Quer- oder Hochformat) oder über einen E-Mail-Einmallink.
4. **Getrennte Träger-Listen auf Knopfdruck:** Über den Stadt-/Landkreis-Splitter teilt Fördy die Teilnehmenden automatisch per PLZ (`MSJ`, `KJR München-Land`, `Sonstige`) auf und erzeugt direkt gefilterte PDF-Listen je Förderträger.
5. **Offizielles MSJ-PDF & versiegelte Einreichung:** Das offizielle PDF-Formular (`AcroForm`) wird inklusive eingebetteter Unterschriften, Zuschussberechnung, Antrags-Check und Integritätsnachweis automatisch befüllt und versendet.

---

## 3. Wie es funktioniert (Architektur & Technik)

- **Frontend & Backend:** Next.js 16 (App Router, Cache Components, Server Actions) mit React 19, TypeScript und Tailwind CSS 4.
- **Datenbank & Auth:** PostgreSQL (z. B. Supabase über Session Pooler mit `db:supabase-lockdown` zum Sperren der öffentlichen REST-API) via **Prisma 8** (`@prisma/orm-postgres`), Authentifizierung über **NextAuth v5** (Credentials + JWT, Rollen `Vereins-Admin` und `Übungsleiter/in`).
- **Browser-Import (Datenschutz-by-Design):** Excel (`.xlsx` über `exceljs`), `.csv` (`papaparse`), Text-PDF (`pdf.js`) und Fotos/Scans (`tesseract.js` mit deutscher OCR) werden **lokal im Browser** geparst und vor dem Speichern mit Spaltenerkennung, Validierung und Dublettencheck geprüft.
- **Förder-Engine (`src/lib/subsidy/`):**
  - `programs.ts`: Regelwerke für `MSJ`, `KJR` und `BSJ` (Tagessatz 5 €, Übernachtungssatz 12 €, Grenzen & Fristen).
  - `compliance.ts`: Live-Antrags-Check mit Bewertung (`ok`, `warn`, `error`) und exakter Berechnung der förderfähigen Personen.
  - `municipalityDetector.ts`: PLZ-basierte Trennung zwischen Stadt München (`MSJ`), Landkreis München (`KJR`) und sonstigen Wohnorten.
- **PDF-Erzeugung (`src/lib/pdf/`):** `pdf-lib` befüllt das offizielle MSJ-AcroForm, bettet entschlüsselte PNG-Unterschriften ein und unterstützt per `?scope=MSJ|KJR|OTHER|ALL` gefilterte Teil-Exporte.
- **Kryptografie & DSGVO (`src/lib/crypto/`):** Unterschriftenbilder werden **AES-256-GCM-verschlüsselt** in der Datenbank abgelegt; eine fortlaufende SHA-256-Hash-Kette mit Server-Zeitstempel (*Certificate of Integrity*) macht Manipulationen nachweisbar. Nach Einreichung durch die Vereinsvertretung wird die Maßnahme gesperrt (`isLocked`). Zudem gibt es U16-Einwilligungslinks, Datenexport (Art. 15/20 DSGVO), Löschfunktionen unter Beachtung der Aufbewahrungsfrist (Art. 17 DSGVO) und ein Audit-Protokoll.
- **Richtlinien-Monitor (`src/lib/guidelines/crawler.ts`):** Ruft Förderseiten unter Beachtung der `robots.txt` ab und erkennt Änderungen über SHA-256-Vergleich.

---

## 4. Grundfunktionen der App im Überblick

| Bereich / Route | Funktionen |
| --- | --- |
| **Anmeldung & Team** (`/login`, `/register`, `/profile`, `/settings`) | Registrierung als neuer Verein oder Beitritt als Übungsleiter/in per Einladungscode (z. B. `ZV-DEMO26`), Rollen- und Profilverwaltung, E-Mail- & DSGVO-Audit-Einstellungen. |
| **Dashboard** (`/dashboard`) | Überblick über eigene/alle Maßnahmen, gesicherter vs. erwarteter Zuschuss, offene Anträge und Fristen. |
| **Mitglieder-Stammdaten** (`/participants`, `/participants/import`, `/participants/[id]`) | Filterbare Mitgliederliste (inkl. fehlender E-Mail, fehlender U16-Einwilligung, Lizenzen), Drag-&-Drop-Import aus Excel/CSV/PDF/Foto mit OCR & Excel-Vorlage, DSGVO-Datenexport und Einwilligungsverwaltung. |
| **Maßnahmenplanung** (`/events`, `/events/new`, `/events/[eventId]`) | Tages- (`DAY_CAMP`) und Übernachtungsmaßnahmen (`OVERNIGHT_CAMP`) anlegen; issue-first sortierte Maßnahmenübersicht; KPI-Karten für gesicherten Zuschuss, Teilnehmende, Betreuende inkl. sofortiger Anzeige fehlender lizenzierter Betreuender (`(X fehlt)`) und Einreichungsfrist; Drag-&-Drop-Zuweisung aus den Stammdaten. |
| **Digitale Unterschriften** (`/sign/[token]`, `/consent/[token]`) | Mobile-/Tablet-optimierte Unterschriften-Runde vor Ort oder Versand persönlicher Signatur- und U16-Einwilligungs-Links per E-Mail. |
| **Stadt-/Landkreis-Splitter** (`/events/[eventId]/split`) | Automatische PLZ-Aufteilung in **MSJ (Stadt München)**, **KJR (Landkreis München)** und **Sonstige** inklusive direktem PDF-Download je Gruppe (`?scope=MSJ|KJR|OTHER`). |
| **Antrag & Export** (`/events/[eventId]/export`) | Vorschau & Download des (standardmäßig auf den gewählten Förderträger gefilterten oder optional gesamten `?scope=ALL`) PDF-Antrags, Antrags-Check, Integritäts-Zertifikat, elektronische Schlussunterschrift der Vereinsvertretung und Versand/Versiegelung. |
| **Richtlinien-Monitor** (`/guide`) | Übersicht der hinterlegten Förderbedingungen und manueller Abgleich der Träger-Webseiten auf Regeländerungen. |
