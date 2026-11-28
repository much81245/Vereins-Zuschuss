# Vereins-Zuschuss – digitale Zuschussanträge für Sportvereine

Ehrenamtliche Übungsleiter/innen verbringen viel Zeit damit, Teilnehmerlisten von Hand
auszufüllen, Daten von Kindern abzufragen und Unterschriften auf Papier zu sammeln. Fehlt eine
Angabe, gibt es keinen Zuschuss. Diese Web-App digitalisiert den gesamten Ablauf – von der
Anmeldeliste bis zum unterschriebenen, versendeten Förderantrag – DSGVO-konform.

## Funktionen

| Bereich | Was die App macht |
| --- | --- |
| **Anmeldung & Rollen** | Login, Registrierung als **Vereins-Admin** (neuer Verein) oder als **Übungsleiter/in** per Einladungscode. Profilseite, Team- & Rollenverwaltung unter „Verein“. |
| **Übungsleiter-Sicht** | Dashboard mit eigenen Maßnahmen, Teilnehmenden und **voraussichtlichem bzw. gesichertem Zuschuss**. |
| **Import per Drag & Drop** | Excel (.xlsx), CSV, PDF mit Textebene sowie **Fotos/Scans per OCR** (Tesseract, deutsch). Automatische Spaltenerkennung, editierbare Vorschau, Validierung, Dubletten-Erkennung. Die Datei wird **nur im Browser** gelesen. Excel-Vorlage zum Download. |
| **Teilnehmende eintragen** | Stammdaten per **Drag & Drop** in die Tagesliste ziehen (Mehrfachauswahl, „alle Tage“), Datei direkt auf die Liste ziehen, Fast-Search. |
| **Förderregeln Bayern** | Regelwerk für MSJ (Stadt München), KJR München-Land und BSJ: Sätze, Altersgrenzen, Betreuungsschlüssel 1:15, Mindestdauer, Frist, Wohnsitz. **Antrags-Check** prüft jede Maßnahme live. |
| **Richtlinien-Monitor** | Crawler ruft die Seiten der Förderträger ab (beachtet robots.txt), extrahiert Beträge/Fördertexte und meldet Änderungen per SHA-256-Vergleich. |
| **Unterschriften** | Touch/Stift/Maus-Unterschrift, **Unterschriften-Runde** (Tablet wird herumgereicht). Hash-Kette mit Server-Zeitstempel; das Unterschriftsbild wird **AES-256-GCM-verschlüsselt** gespeichert. |
| **Antrag ausfüllen** | Das **offizielle MSJ-Formular** (AcroForm) wird automatisch befüllt, die Unterschriften werden in die Spalte „Eigenhändige Unterschrift“ eingesetzt. Anhang: Zuschussberechnung, Antrags-Check, Certificate of Integrity. |
| **Unterschreiben & versenden** | Vereinsvertretung unterschreibt elektronisch → Maßnahme wird gesperrt, Datensatz versiegelt und das PDF per E-Mail an den Förderträger gesendet (ohne SMTP: Demo-Modus). |
| **DSGVO** | U16-Einwilligungen, Datenauskunft als JSON (Art. 15/20), Löschung (Art. 17) unter Beachtung der Aufbewahrungspflicht, Audit-Protokoll, verschlüsselte Unterschriften, gehashte IP/User-Agent. |

## Demo starten

Voraussetzungen: Node.js 20+, PostgreSQL 15+.

```bash
npm install
```

```bash
cp .env.example .env   # DATABASE_URL und AUTH_SECRET eintragen
```

```bash
npx prisma db update   # Tabellen anlegen
```

```bash
npm run seed           # Demo-Verein mit Daten
```

```bash
npm run dev
```

Dann <http://localhost:3000> öffnen.

| Rolle | E-Mail | Passwort |
| --- | --- | --- |
| Vereins-Admin | `admin@demo-verein.de` | `demo1234` |
| Übungsleiter/in | `trainer@demo-verein.de` | `demo1234` |

Einladungscode für neue Übungsleiter: `ZV-DEMO26`

### Demo-Ablauf (ca. 5 Minuten)

1. Als Admin anmelden → **Teilnehmende → Excel / PDF / Foto importieren** → `public/demo/teilnehmerliste-beispiel.xlsx` (oder `.pdf`/`.csv`) hineinziehen → übernehmen.
2. **Maßnahmen → Ferien-Spieletag**: neue Kinder aus den Stammdaten in die Liste ziehen; „Unterschriften-Runde starten“ und unterschreiben – der gesicherte Zuschuss steigt live.
3. **Maßnahmen → Sommer-Zeltlager** (vollständig unterschrieben) → „Antrag erstellen & einreichen“ → PDF-Vorschau → unterschreiben → einreichen.
4. **Richtlinien** → „Jetzt auf Änderungen prüfen“ (Crawler).
5. **Verein** → Einladungscode, Team, DSGVO-Protokoll.

### Supabase als Datenbank

1. In Supabase unter **Project Settings → Database → Connect** die Verbindungszeichenfolge
   des **Session Poolers** (Port 5432) kopieren. Den Transaction Pooler (Port 6543) nicht
   verwenden.
2. In `.env` eintragen. Sonderzeichen im Passwort URL-kodieren und SSL aktivieren:

   ```
   DATABASE_URL="postgresql://postgres.<projekt-ref>:<passwort>@aws-1-eu-west-3.pooler.supabase.com:5432/postgres?sslmode=require&uselibpqcompat=true"
   ```

3. Tabellen anlegen, Daten absichern, Demo-Daten laden:

   ```bash
   npx prisma db update
   ```

   ```bash
   npm run db:supabase-lockdown
   ```

   ```bash
   npm run seed
   ```

`db:supabase-lockdown` ist wichtig: Supabase gibt Tabellen im Schema `public` standardmäßig
über die öffentliche REST-API (anon-Key) frei. Das Skript entzieht diese Rechte, sodass die
personenbezogenen Daten nur über den Server der App erreichbar sind. Die App verbindet sich
direkt per Postgres und nutzt weder Supabase-Auth noch die Data API.

Rechenzentrum `eu-west-3` (Paris) liegt in der EU – für die DSGVO zusätzlich mit Supabase
einen Auftragsverarbeitungsvertrag (DPA) abschließen.

### Online-Demo bereitstellen

Die App läuft auf jedem Node-Hosting (z. B. Vercel) mit einer gehosteten PostgreSQL-Datenbank
(z. B. Supabase, siehe oben). Auf Vercel zusätzlich `DATABASE_POOL_MAX=2` setzen. Umgebungsvariablen aus `.env.example` setzen
(`DEMO_MODE=true` blendet die Demo-Zugänge auf der Login-Seite ein; der Wert wird beim Build
gelesen), einmalig `npx prisma db update` und `npm run seed` gegen die Datenbank ausführen.

## Technik

- Next.js 16 (App Router, Cache Components, Server Actions), React 19, Tailwind CSS 4
- Prisma 8 (`@prisma/orm-postgres`) – Contract aus `prisma/schema.prisma`
- NextAuth v5 (Credentials, JWT)
- pdf-lib (Formular befüllen), exceljs, papaparse, pdf.js, tesseract.js (OCR)

Wichtige Verzeichnisse:

```
src/lib/subsidy/programs.ts     Förderprogramme & Regeln (Bayern)
src/lib/subsidy/compliance.ts   Antrags-Check
src/lib/import/                 Spaltenerkennung & Datei-Parser (Browser)
src/lib/pdf/                    MSJ-Formular befüllen
src/lib/guidelines/crawler.ts   Richtlinien-Monitor
src/lib/crypto/                 Hash-Kette & Feldverschlüsselung
scripts/seed-demo.ts            Demo-Daten
```

> **Hinweis:** Die hinterlegten Fördersätze und -bedingungen sind Demo-Werte und müssen vor einer
> echten Einreichung mit der jeweils gültigen Richtlinie des Förderträgers abgeglichen werden.
