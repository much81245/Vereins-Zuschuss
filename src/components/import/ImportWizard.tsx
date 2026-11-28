// src/components/import/ImportWizard.tsx
"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  UploadCloud,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
} from "lucide-react";
import {
  FIELD_LABELS,
  mapRow,
  validatePerson,
  type ImportField,
  type ImportedPerson,
} from "@/lib/import/columns";
import { importParticipants, type ImportResult } from "@/actions/participant.actions";
import type { ParsedTable } from "@/lib/import/parseFile";
import {
  badgeClasses,
  buttonClasses,
  cn,
  selectClasses,
} from "@/components/ui/primitives";

const FIELD_OPTIONS = Object.keys(FIELD_LABELS) as ImportField[];

const EDIT_COLUMNS: Array<{ key: keyof ImportedPerson; label: string; width: string }> = [
  { key: "firstName", label: "Vorname", width: "w-28" },
  { key: "lastName", label: "Nachname", width: "w-28" },
  { key: "dateOfBirth", label: "Geburtsdatum", width: "w-32" },
  { key: "street", label: "Straße/Nr.", width: "w-40" },
  { key: "zip", label: "PLZ", width: "w-20" },
  { key: "city", label: "Ort", width: "w-32" },
  { key: "juleica", label: "JULEICA", width: "w-24" },
];

export function ImportWizard({
  eventId,
  eventDays,
  onClose,
}: {
  eventId?: string;
  eventDays?: string[];
  onClose?: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ msg: string; ratio?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ImportField[]>([]);
  const [defaultRole, setDefaultRole] = useState<"PARTICIPANT" | "SUPERVISOR">("PARTICIPANT");
  const [persons, setPersons] = useState<ImportedPerson[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [date] = useState<string>(eventDays && eventDays.length > 0 ? "ALL" : "");
  const [result, setResult] = useState<ImportResult | null>(null);

  function remap(t: ParsedTable, m: ImportField[], role: "PARTICIPANT" | "SUPERVISOR") {
    const list = t.rows.map((r) => mapRow(r, m, role)).filter((p) => p.firstName || p.lastName);
    setPersons(list);
    setSelected(list.map((p) => validatePerson(p).length === 0));
  }

  async function handleFile(file: File) {
    setError(null);
    setResult(null);
    setBusy(true);
    setProgress({ msg: `${file.name} wird gelesen…` });
    try {
      const { parseImportFile } = await import("@/lib/import/parseFile");
      const t = await parseImportFile(file, (msg, ratio) => setProgress({ msg, ratio }));
      if (t.rows.length === 0) throw new Error("In der Datei wurden keine Personen gefunden.");
      setTable(t);
      setMapping(t.mapping);
      remap(t, t.mapping, defaultRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Datei konnte nicht gelesen werden.");
      setTable(null);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  function updateMapping(i: number, field: ImportField) {
    if (!table) return;
    const m = [...mapping];
    m[i] = field;
    setMapping(m);
    remap(table, m, defaultRole);
  }

  function updatePerson(i: number, key: keyof ImportedPerson, value: string) {
    setPersons((prev) => {
      const next = [...prev];
      next[i] = { ...next[i]!, [key]: value } as ImportedPerson;
      return next;
    });
  }

  const validation = useMemo(() => persons.map(validatePerson), [persons]);
  const selectedCount = selected.filter(Boolean).length;
  const selectedValid = persons.filter((_, i) => selected[i] && validation[i]!.length === 0);

  async function doImport() {
    if (!table) return;
    setBusy(true);
    setError(null);
    const res = await importParticipants({
      persons: selectedValid,
      source: `${table.source.toUpperCase()} (${table.fileName})`,
      eventId,
      date: eventId ? date : undefined,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setResult(res);
    setTable(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Ergebnis */}
      {result && (
        <div className="rounded-lg border border-success/30 bg-success/10 p-4 text-sm text-fg flex items-start gap-3">
          <CheckCircle2 className="size-4 text-success shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="flex-1">
            <p className="font-semibold">Import abgeschlossen</p>
            <p className="text-xs text-muted mt-0.5 tabular-nums">
              {result.created} neu angelegt · {result.matched} bereits vorhanden (zusammengeführt)
              {eventId ? ` · ${result.attendanceAdded} Einträge in der Maßnahme` : ""}
              {result.rejected.length > 0 ? ` · ${result.rejected.length} abgelehnt` : ""}
            </p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className={buttonClasses("ghost", "text-xs")}>
              Schließen
            </button>
          )}
        </div>
      )}

      {/* Dropzone */}
      {!table && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          data-testid="import-dropzone"
          className={cn(
            "rounded-lg border border-dashed p-8 text-center cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
            dragOver
              ? "border-accent bg-accent-soft"
              : "border-border-strong bg-surface hover:bg-subtle"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            data-testid="import-file-input"
            accept=".xlsx,.xlsm,.csv,.txt,.pdf,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = "";
            }}
          />
          {busy ? (
            <div className="flex flex-col items-center gap-3">
              <div className="h-4 w-48 rounded-md bg-subtle animate-pulse" />
              <p className="text-sm font-medium text-fg">{progress?.msg ?? "Wird verarbeitet…"}</p>
              {progress?.ratio !== undefined && (
                <div className="w-64 h-2 rounded-sm bg-subtle overflow-hidden">
                  <div
                    className="h-full bg-accent transition-[width] duration-150"
                    style={{ width: `${Math.round(progress.ratio * 100)}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              <UploadCloud className="size-6 text-muted mx-auto" strokeWidth={1.75} />
              <p className="mt-3 text-sm font-semibold text-fg">
                Teilnehmerliste hierher ziehen oder klicken
              </p>
              <p className="text-xs text-muted mt-1">
                Die Datei wird nur in deinem Browser ausgelesen – erst die geprüften Daten werden gespeichert.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <span className={badgeClasses("neutral")}>
                  <FileSpreadsheet className="size-3.5" strokeWidth={1.75} /> Excel (.xlsx) &amp; CSV
                </span>
                <span className={badgeClasses("neutral")}>
                  <FileText className="size-3.5" strokeWidth={1.75} /> PDF
                </span>
                <span className={badgeClasses("neutral")}>
                  <ImageIcon className="size-3.5" strokeWidth={1.75} /> Foto / Scan (OCR)
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {!table && (
        <p className="text-xs text-muted">
          Tipp:{" "}
          <a
            href="/api/import/template"
            className="font-medium text-accent hover:underline inline-flex items-center gap-1"
          >
            <Download className="size-3" strokeWidth={1.75} /> Excel-Vorlage herunterladen
          </a>{" "}
          · Beispieldateien:{" "}
          <a href="/demo/massnahme-teilnehmerliste-demo.xlsx" className="text-accent hover:underline">
            Maßnahme-Demo (Excel)
          </a>
          ,{" "}
          <a href="/demo/teilnehmerliste-beispiel.xlsx" className="text-accent hover:underline">
            Excel
          </a>
          ,{" "}
          <a href="/demo/teilnehmerliste-beispiel.csv" className="text-accent hover:underline">
            CSV
          </a>
          ,{" "}
          <a href="/demo/teilnehmerliste-beispiel.pdf" className="text-accent hover:underline">
            PDF
          </a>
        </p>
      )}

      {error && (
        <p className="text-sm text-danger bg-danger/10 px-3 py-2 rounded-md border border-danger/25 flex items-center gap-2">
          <AlertTriangle className="size-4 shrink-0" strokeWidth={1.75} />
          {error}
        </p>
      )}

      {/* Vorschau & Zuordnung */}
      {table && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-fg flex items-center gap-2">
                <span>{table.fileName}</span>
                <span className={badgeClasses("neutral", "uppercase")}>{table.source}</span>
              </p>
              <p className="text-xs text-muted tabular-nums mt-0.5">
                {persons.length} Personen erkannt · {selectedCount} ausgewählt ·{" "}
                {validation.filter((v) => v.length > 0).length} mit fehlenden Angaben
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTable(null)}
              className={buttonClasses("ghost")}
            >
              <X className="size-4" strokeWidth={1.75} /> Andere Datei
            </button>
          </div>

          {table.note && (
            <p className="text-xs text-warning bg-warning/10 border border-warning/25 rounded-md px-3 py-2">
              {table.note}
            </p>
          )}

          {/* Spaltenzuordnung */}
          <div className="rounded-md border border-border bg-subtle p-3">
            <p className="text-xs font-medium text-muted mb-2">
              Spaltenzuordnung (automatisch erkannt)
            </p>
            <div className="flex flex-wrap gap-2">
              {table.headers.map((h, i) => (
                <label
                  key={i}
                  className="h-8 text-xs bg-surface border border-border rounded-md px-2 flex items-center gap-1.5"
                >
                  <span className="text-muted max-w-32 truncate" title={h}>
                    {h || `Spalte ${i + 1}`}
                  </span>
                  <span className="text-faint">→</span>
                  <select
                    value={mapping[i] ?? "ignore"}
                    onChange={(e) => updateMapping(i, e.target.value as ImportField)}
                    className="bg-transparent text-fg font-medium focus:outline-none"
                  >
                    {FIELD_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {FIELD_LABELS[f]}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border bg-surface max-h-[420px]">
            <table className="min-w-full text-xs">
              <thead className="bg-surface sticky top-0 z-10">
                <tr className="h-9 border-b border-border text-muted text-left">
                  <th className="px-2 font-medium">
                    <input
                      type="checkbox"
                      className="accent-accent"
                      checked={selectedCount === persons.length && persons.length > 0}
                      onChange={(e) => setSelected(persons.map(() => e.target.checked))}
                    />
                  </th>
                  {EDIT_COLUMNS.map((c) => (
                    <th key={c.key} className="px-2 font-medium">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-2 font-medium">Rolle</th>
                  <th className="px-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {persons.map((p, i) => {
                  const errs = validation[i]!;
                  return (
                    <tr
                      key={i}
                      className={cn(
                        "h-10 border-b border-border last:border-b-0 hover:bg-subtle transition-colors duration-150",
                        errs.length > 0 && "bg-warning/10"
                      )}
                    >
                      <td className="px-2 text-center">
                        <input
                          type="checkbox"
                          className="accent-accent"
                          checked={selected[i] ?? false}
                          onChange={(e) =>
                            setSelected((prev) => {
                              const n = [...prev];
                              n[i] = e.target.checked;
                              return n;
                            })
                          }
                        />
                      </td>
                      {EDIT_COLUMNS.map((c) => (
                        <td key={c.key} className="px-1">
                          <input
                            type={c.key === "dateOfBirth" ? "date" : "text"}
                            value={String(p[c.key] ?? "")}
                            onChange={(e) => updatePerson(i, c.key, e.target.value)}
                            className={`${c.width} h-8 rounded-sm border border-transparent hover:border-border focus:border-accent bg-transparent px-1.5 text-fg focus:outline-none`}
                          />
                        </td>
                      ))}
                      <td className="px-1">
                        <select
                          value={p.role}
                          onChange={(e) => updatePerson(i, "role", e.target.value)}
                          className="h-8 rounded-sm border border-border bg-surface px-1.5 text-fg"
                        >
                          <option value="PARTICIPANT">Teilnehmer/in</option>
                          <option value="SUPERVISOR">Betreuer/in</option>
                        </select>
                      </td>
                      <td className="px-2 whitespace-nowrap">
                        {errs.length === 0 ? (
                          <span className="inline-flex items-center gap-1 text-success font-medium">
                            <CheckCircle2 className="size-3.5" strokeWidth={1.75} />
                            vollständig
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-warning"
                            title={errs.join(", ")}
                          >
                            <AlertTriangle className="size-3.5 shrink-0" strokeWidth={1.75} />
                            {errs[0]}
                            {errs.length > 1 ? ` (+${errs.length - 1})` : ""}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="text-xs font-medium text-muted space-y-1 block">
              <span>Standard-Rolle</span>
              <select
                value={defaultRole}
                onChange={(e) => {
                  const r = e.target.value as "PARTICIPANT" | "SUPERVISOR";
                  setDefaultRole(r);
                  remap(table, mapping, r);
                }}
                className={`${selectClasses} block`}
              >
                <option value="PARTICIPANT">Teilnehmer/in</option>
                <option value="SUPERVISOR">Betreuer/in</option>
              </select>
            </label>
            <button
              type="button"
              disabled={busy || selectedValid.length === 0}
              onClick={doImport}
              data-testid="import-submit"
              className={buttonClasses("primary")}
            >
              {busy
                ? "Wird übernommen…"
                : `${selectedValid.length} Person(en) übernehmen${eventId ? " & eintragen" : ""}`}
            </button>
          </div>
          {selectedCount > selectedValid.length && (
            <p className="text-xs text-warning tabular-nums">
              {selectedCount - selectedValid.length} ausgewählte Zeile(n) sind unvollständig und
              werden erst nach Korrektur übernommen.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
