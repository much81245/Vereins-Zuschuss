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
  Loader2,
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
  const [date, setDate] = useState<string>(eventDays && eventDays.length > 1 ? "ALL" : eventDays?.[0] ?? "");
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
    <div className="space-y-5">
      {/* Ergebnis */}
      {result && (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-900 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Import abgeschlossen</p>
            <p>
              {result.created} neu angelegt · {result.matched} bereits vorhanden (zusammengeführt)
              {eventId ? ` · ${result.attendanceAdded} Einträge in der Maßnahme` : ""}
              {result.rejected.length > 0 ? ` · ${result.rejected.length} abgelehnt` : ""}
            </p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="text-green-800 font-semibold cursor-pointer">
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
          data-testid="import-dropzone"
          className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
            dragOver ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-white hover:bg-slate-50"
          }`}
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
            <div className="flex flex-col items-center gap-3 text-slate-700">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              <p className="text-sm font-medium">{progress?.msg ?? "Wird verarbeitet…"}</p>
              {progress?.ratio !== undefined && (
                <div className="w-64 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-blue-600" style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
                </div>
              )}
            </div>
          ) : (
            <>
              <UploadCloud className="h-10 w-10 text-blue-600 mx-auto" />
              <p className="mt-3 font-semibold text-slate-900">
                Teilnehmerliste hierher ziehen oder klicken
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Die Datei wird nur in deinem Browser ausgelesen – erst die geprüften Daten werden gespeichert.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-800">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel (.xlsx) & CSV
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-red-800">
                  <FileText className="h-3.5 w-3.5" /> PDF
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 text-purple-800">
                  <ImageIcon className="h-3.5 w-3.5" /> Foto / Scan (OCR)
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {!table && (
        <p className="text-xs text-slate-500">
          Tipp:{" "}
          <a href="/api/import/template" className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
            <Download className="h-3 w-3" /> Excel-Vorlage herunterladen
          </a>{" "}
          · Beispieldateien:{" "}
          <a href="/demo/teilnehmerliste-beispiel.xlsx" className="text-blue-600 hover:underline">
            Excel
          </a>
          ,{" "}
          <a href="/demo/teilnehmerliste-beispiel.csv" className="text-blue-600 hover:underline">
            CSV
          </a>
          ,{" "}
          <a href="/demo/teilnehmerliste-beispiel.pdf" className="text-blue-600 hover:underline">
            PDF
          </a>
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-xl border border-red-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {/* Vorschau & Zuordnung */}
      {table && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-slate-900">
                {table.fileName}{" "}
                <span className="ml-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 uppercase">
                  {table.source}
                </span>
              </p>
              <p className="text-xs text-slate-500">
                {persons.length} Personen erkannt · {selectedCount} ausgewählt ·{" "}
                {validation.filter((v) => v.length > 0).length} mit fehlenden Angaben
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTable(null)}
              className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" /> Andere Datei
            </button>
          </div>

          {table.note && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">{table.note}</p>
          )}

          {/* Spaltenzuordnung */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-600 mb-2">Spaltenzuordnung (automatisch erkannt)</p>
            <div className="flex flex-wrap gap-2">
              {table.headers.map((h, i) => (
                <label key={i} className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                  <span className="text-slate-500 max-w-32 truncate" title={h}>
                    {h || `Spalte ${i + 1}`}
                  </span>
                  <span className="text-slate-300">→</span>
                  <select
                    value={mapping[i] ?? "ignore"}
                    onChange={(e) => updateMapping(i, e.target.value as ImportField)}
                    className="bg-transparent text-slate-900 font-medium focus:outline-none"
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

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white max-h-[420px]">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 sticky top-0 z-10">
                <tr>
                  <th className="px-2 py-2">
                    <input
                      type="checkbox"
                      checked={selectedCount === persons.length && persons.length > 0}
                      onChange={(e) => setSelected(persons.map(() => e.target.checked))}
                    />
                  </th>
                  {EDIT_COLUMNS.map((c) => (
                    <th key={c.key} className="px-2 py-2 text-left font-semibold text-slate-600">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-2 py-2 text-left font-semibold text-slate-600">Rolle</th>
                  <th className="px-2 py-2 text-left font-semibold text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {persons.map((p, i) => {
                  const errs = validation[i]!;
                  return (
                    <tr key={i} className={errs.length > 0 ? "bg-amber-50/60" : ""}>
                      <td className="px-2 py-1 text-center">
                        <input
                          type="checkbox"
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
                        <td key={c.key} className="px-1 py-1">
                          <input
                            type={c.key === "dateOfBirth" ? "date" : "text"}
                            value={String(p[c.key] ?? "")}
                            onChange={(e) => updatePerson(i, c.key, e.target.value)}
                            className={`${c.width} rounded-md border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent px-1.5 py-1 text-slate-900 focus:outline-none`}
                          />
                        </td>
                      ))}
                      <td className="px-1 py-1">
                        <select
                          value={p.role}
                          onChange={(e) => updatePerson(i, "role", e.target.value)}
                          className="rounded-md border border-slate-200 bg-white px-1 py-1 text-slate-900"
                        >
                          <option value="PARTICIPANT">Teilnehmer/in</option>
                          <option value="SUPERVISOR">Betreuer/in</option>
                        </select>
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        {errs.length === 0 ? (
                          <span className="text-green-700 font-medium">✓ vollständig</span>
                        ) : (
                          <span className="text-amber-800" title={errs.join(", ")}>
                            ⚠ {errs[0]}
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
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs text-slate-600">
                Standard-Rolle
                <select
                  value={defaultRole}
                  onChange={(e) => {
                    const r = e.target.value as "PARTICIPANT" | "SUPERVISOR";
                    setDefaultRole(r);
                    remap(table, mapping, r);
                  }}
                  className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="PARTICIPANT">Teilnehmer/in</option>
                  <option value="SUPERVISOR">Betreuer/in</option>
                </select>
              </label>
              {eventId && eventDays && (
                <label className="text-xs text-slate-600">
                  In Maßnahme eintragen für
                  <select
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {eventDays.length > 1 && <option value="ALL">Alle {eventDays.length} Tage</option>}
                    {eventDays.map((d) => (
                      <option key={d} value={d}>
                        {d.split("-").reverse().join(".")}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <button
              type="button"
              disabled={busy || selectedValid.length === 0}
              onClick={doImport}
              data-testid="import-submit"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {selectedValid.length} Person(en) übernehmen
              {eventId ? " & eintragen" : ""}
            </button>
          </div>
          {selectedCount > selectedValid.length && (
            <p className="text-xs text-amber-800">
              {selectedCount - selectedValid.length} ausgewählte Zeile(n) sind unvollständig und werden erst nach
              Korrektur übernommen.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
