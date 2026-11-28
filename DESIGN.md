# DESIGN.md – Dashboard Design System

> Verbindliche Regeln für alle UI-Arbeiten (Menschen und Agenten).
> Stack: Tailwind CSS v4, shadcn/ui, Lucide Icons. Bei Konflikten gilt dieses Dokument.

## 1. Prinzipien

- **Ruhig statt laut.** Inhalt und Daten stehen im Vordergrund, nicht die Deko.
- **Wenige Farben.** Neutrale Grautöne + genau eine Akzentfarbe.
- **Dichte mit Struktur.** Dashboards dürfen kompakt sein, Hierarchie kommt über Typografie und Abstände, nicht über Rahmen und Schatten.
- **Konsistenz vor Kreativität.** Nur Tokens aus diesem Dokument verwenden. Keine Ad-hoc-Werte wie `mt-[13px]`.

## 2. Design Tokens (`app.css`)

```css
@import "tailwindcss";

@theme {
  /* Schrift */
  --font-sans: "Geist", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, monospace;

  /* Neutral (leicht warm, kein reines Grau) */
  --color-bg: #fafaf9;
  --color-surface: #ffffff;
  --color-subtle: #f4f4f2;
  --color-border: #e7e5e2;
  --color-border-strong: #d6d3cf;
  --color-fg: #1c1b1a;
  --color-muted: #6b6864;
  --color-faint: #a19d98;

  /* Akzent (eine Farbe, gedeckt) */
  --color-accent: #2f5d50;
  --color-accent-hover: #264c42;
  --color-accent-soft: #e8efec;
  --color-accent-fg: #ffffff;

  /* Status – nur für Status, nie zur Deko */
  --color-success: #2e7d4f;
  --color-warning: #b26b00;
  --color-danger: #c0392b;
  --color-info: #2f5f8a;

  /* Radius */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
}

.dark {
  --color-bg: #121211;
  --color-surface: #1a1918;
  --color-subtle: #222120;
  --color-border: #2c2b29;
  --color-border-strong: #3a3836;
  --color-fg: #ecebe9;
  --color-muted: #9c9893;
  --color-faint: #6b6864;
  --color-accent: #6fa894;
  --color-accent-hover: #82b8a5;
  --color-accent-soft: #1f2c28;
  --color-accent-fg: #0f1412;
}
```

Klassen nutzen: `bg-bg`, `bg-surface`, `text-fg`, `text-muted`, `border-border`, `bg-accent`, `text-accent` usw.
**Niemals** Tailwind-Standardfarben direkt (`bg-blue-500`, `text-gray-600`).

## 3. Typografie

| Rolle | Klassen |
|---|---|
| Seitentitel | `text-xl font-semibold tracking-tight` |
| Abschnitt | `text-sm font-semibold` |
| Fließtext | `text-sm text-fg` |
| Sekundär | `text-sm text-muted` |
| Label / Meta | `text-xs text-muted` |
| KPI-Zahl | `text-2xl font-semibold tabular-nums tracking-tight` |
| Tabellen-Zahlen | `tabular-nums text-right` |

- Basisgröße im Dashboard ist `text-sm` (14px).
- Maximal zwei Gewichte pro Ansicht: `font-normal` und `font-semibold`.
- Keine Großbuchstaben-Überschriften außer kleinen Labels (`text-xs uppercase tracking-wide text-faint`), sparsam.

## 4. Abstände & Layout

- Raster: 4px. Erlaubt: `1, 2, 3, 4, 6, 8, 12, 16`.
- Seitenrand: `px-6 py-6`, ab `lg`: `px-8`.
- Abstand zwischen Abschnitten: `space-y-8`.
- Innerhalb von Komponenten: `gap-2` bis `gap-4`.
- Max. Inhaltsbreite: `max-w-screen-2xl mx-auto`.

### App-Shell

```
┌──────────┬──────────────────────────────────┐
│ Sidebar  │ Topbar (h-14, border-b)          │
│ w-60     ├──────────────────────────────────┤
│ border-r │ Seitentitel + Aktionen           │
│ bg-bg    │ KPI-Reihe (grid 2/4 Spalten)     │
│          │ Hauptinhalt (Chart, Tabelle)     │
└──────────┴──────────────────────────────────┘
```

- Sidebar: `w-60 border-r border-border bg-bg`, einklappbar auf `w-14` (nur Icons).
- Nav-Item: `h-8 px-2 rounded-md text-sm text-muted hover:bg-subtle hover:text-fg`; aktiv: `bg-subtle text-fg font-medium`.
- Topbar: `h-14 border-b border-border flex items-center px-6`, enthält Breadcrumb, Suche (`⌘K`), User-Menü.

## 5. Komponenten

### Flächen
- Standard-Panel: `bg-surface border border-border rounded-lg`.
- **Keine Schatten** auf Panels. Schatten nur für schwebende Elemente (Dropdown, Popover, Dialog): `shadow-lg`.
- Nicht alles in Karten packen. Abschnitte dürfen auch nur durch Überschrift + Abstand getrennt sein.

### Buttons (shadcn `Button`)
| Variante | Klassen |
|---|---|
| Primär | `h-8 px-3 rounded-md bg-accent text-accent-fg hover:bg-accent-hover text-sm font-medium` |
| Sekundär | `h-8 px-3 rounded-md border border-border bg-surface hover:bg-subtle text-sm` |
| Ghost | `h-8 px-2 rounded-md text-muted hover:bg-subtle hover:text-fg` |
| Destruktiv | wie Sekundär, `text-danger` |

- Pro Ansicht maximal **ein** Primär-Button.
- Icon + Text: Icon `size-4`, `gap-1.5`.

### KPI-Karte
```html
<div class="rounded-lg border border-border bg-surface p-4">
  <p class="text-xs text-muted">Umsatz (30 Tage)</p>
  <p class="mt-1 text-2xl font-semibold tabular-nums tracking-tight">48.210 €</p>
  <p class="mt-1 text-xs text-success">+4,2 % <span class="text-muted">vs. Vormonat</span></p>
</div>
```
Kein Icon-Kreis, kein Verlauf, keine Sparkline-Pflicht.

### Tabellen
- Kopf: `text-xs font-medium text-muted border-b border-border h-9`.
- Zeile: `h-10 border-b border-border hover:bg-subtle`.
- Keine Zebra-Streifen, keine vertikalen Linien.
- Zahlen rechtsbündig mit `tabular-nums`.
- Leerer Zustand: kurzer Satz + eine Aktion, keine Illustration.

### Formulare
- Input: `h-8 rounded-md border border-border bg-surface px-2.5 text-sm focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:border-accent`.
- Label über dem Feld: `text-sm font-medium`, Hilfetext `text-xs text-muted`.

### Badges / Status
- `inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium`.
- Hintergrund: Statusfarbe mit 10 % Deckkraft (`bg-success/10 text-success`).
- Optional 6px-Punkt statt Hintergrund.

### Charts (Recharts / Tremor)
- Hauptserie in `--color-accent`, weitere in Neutralstufen, nicht in Regenbogenfarben.
- Gitternetz: nur horizontal, `--color-border`, gestrichelt oder sehr hell.
- Keine 3D-, Donut-Spielereien ohne Grund. Linie oder Balken bevorzugen.
- Achsenbeschriftung `text-xs text-faint`.

## 6. Icons

- Nur **Lucide**, `size-4` (in Buttons/Nav), `stroke-width` 1.75.
- Farbe erbt vom Text (`text-muted`), nie bunt.
- Keine Emojis als Icons.

## 7. Interaktion & Motion

- Übergänge: `transition-colors duration-150`. Keine Bounce- oder Scale-Effekte.
- Fokus immer sichtbar (`focus-visible:ring-2`).
- Ladezustände: Skeletons (`bg-subtle animate-pulse rounded-md`), keine Spinner im Inhalt.
- Tastatur: `⌘K` Command-Palette, `Esc` schließt Overlays.

## 8. Barrierefreiheit

- Kontrast mind. WCAG AA (4.5:1 für Text).
- Status nie nur über Farbe – immer Text oder Icon dazu.
- Klickflächen mind. 32px Höhe.

## 9. Verboten (Anti-AI-Look)

- ❌ Lila/blaue Verläufe, Glow, Glassmorphism, `backdrop-blur` als Deko
- ❌ `rounded-2xl`/`rounded-3xl` auf Panels
- ❌ Schatten auf jeder Karte
- ❌ Icons in farbigen Kreisen über jeder KPI
- ❌ Emojis in UI-Texten oder als Icons
- ❌ Gradient-Text in Überschriften
- ❌ Marketing-Floskeln im UI („Unlock your potential“) – Texte kurz und sachlich
- ❌ Zentrierte Layouts im Dashboard – alles linksbündig
- ❌ Mehr als eine Akzentfarbe

## 10. Texte (Microcopy)

- Deutsch, Du-Form oder Sie-Form – **eine** Variante durchziehen.
- Buttons mit Verb: „Speichern“, „Export starten“ – nicht „OK“.
- Zahlenformat: `de-DE` (`48.210,50 €`, `28.11.2026`).

## 11. Checkliste für den Agenten

Vor jeder Abgabe prüfen:
1. Nur Tokens aus Abschnitt 2 verwendet?
2. Maximal ein Primär-Button pro Ansicht?
3. Keine Schatten auf statischen Flächen?
4. Zahlen mit `tabular-nums`?
5. Dark Mode getestet?
6. Nichts aus Abschnitt 9 enthalten?
7. Bestehende shadcn-Komponente genutzt statt neu gebaut?
