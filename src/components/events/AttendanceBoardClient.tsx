// src/components/events/AttendanceBoardClient.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  PenLine,
  CheckCircle2,
  Trash2,
  X,
  Award,
  GripVertical,
  UploadCloud,
  Users,
  ShieldCheck,
  Plus,
  PlayCircle,
} from "lucide-react";
import { addAttendanceBulk, removeAttendanceEntry } from "@/actions/event.actions";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";
import { ImportWizard } from "@/components/import/ImportWizard";

export interface AttendanceRowItem {
  id: string;
  participantId: string;
  firstName: string;
  lastName: string;
  participantType: "PARTICIPANT" | "SUPERVISOR";
  date: string;
  isPresent: boolean;
  subsidyRate: string;
  subsidyEligible: boolean;
  signatureHashPreview: string | null;
  signedAt: string | null;
}

export interface PoolPerson {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  zip: string;
  city: string;
  hasLicense: boolean;
  consentMissing: boolean;
}

type Role = "PARTICIPANT" | "SUPERVISOR";
const DND_TYPE = "application/x-zuschuss-participants";

function formatDay(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
}

export function AttendanceBoardClient({
  eventId,
  days,
  defaultDate,
  isLocked,
  rows,
  pool,
}: {
  eventId: string;
  days: string[];
  defaultDate: string;
  isLocked: boolean;
  rows: AttendanceRowItem[];
  pool: PoolPerson[];
}) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [allDays, setAllDays] = useState(days.length > 1);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [dropTarget, setDropTarget] = useState<Role | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [signQueue, setSignQueue] = useState<AttendanceRowItem[]>([]);

  const dayRows = rows.filter((r) => r.date === selectedDate);
  const onDay = new Set(dayRows.map((r) => r.participantId));
  const q = query.trim().toLowerCase();
  const filteredPool = pool.filter(
    (p) =>
      !onDay.has(p.id) &&
      (!q || `${p.firstName} ${p.lastName} ${p.city} ${p.zip}`.toLowerCase().includes(q))
  );

  async function add(ids: string[], role: Role) {
    if (ids.length === 0 || isLocked) return;
    setBusy(true);
    setFeedback(null);
    const res = await addAttendanceBulk({
      eventId,
      participantIds: ids,
      participantType: role,
      date: allDays ? "ALL" : selectedDate,
    });
    setBusy(false);
    if (res.error && !res.added) {
      setFeedback({ type: "err", msg: res.error });
    } else {
      setFeedback({
        type: "ok",
        msg: `${res.added} Eintrag/Einträge hinzugefügt${allDays ? " (alle Tage)" : ""}${
          res.skipped ? ` · ${res.skipped} bereits vorhanden` : ""
        }.`,
      });
      setPicked(new Set());
      router.refresh();
    }
  }

  async function handleRemove(attendanceId: string) {
    setBusy(true);
    const res = await removeAttendanceEntry(eventId, attendanceId);
    setBusy(false);
    if (res.error) setFeedback({ type: "err", msg: res.error });
    else router.refresh();
  }

  function onDragStartPerson(e: React.DragEvent, id: string) {
    const ids = picked.has(id) ? Array.from(picked) : [id];
    e.dataTransfer.setData(DND_TYPE, JSON.stringify(ids));
    e.dataTransfer.setData("text/plain", ids.join(","));
    e.dataTransfer.effectAllowed = "copy";
  }

  function onDropZone(e: React.DragEvent, role: Role) {
    e.preventDefault();
    setDropTarget(null);
    if (isLocked) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setShowImport(true);
      return;
    }
    const raw = e.dataTransfer.getData(DND_TYPE);
    if (!raw) return;
    try {
      void add(JSON.parse(raw) as string[], role);
    } catch {
      /* ignore */
    }
  }

  const unsignedToday = dayRows.filter((r) => !r.signatureHashPreview);

  return (
    <div className="space-y-4">
      {/* Tagesauswahl */}
      <div className="flex flex-wrap items-center gap-2">
        {days.map((d) => {
          const count = rows.filter((r) => r.date === d).length;
          const signed = rows.filter((r) => r.date === d && r.signatureHashPreview).length;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDate(d)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                d === selectedDate
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {formatDay(d)}
              <span className={`ml-1.5 ${d === selectedDate ? "text-blue-100" : "text-slate-400"}`}>
                {signed}/{count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Stammdaten-Pool */}
        {!isLocked && (
          <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-600" />
                  Stammdaten
                </h2>
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Liste importieren
                </button>
              </div>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, Ort oder PLZ…"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={allDays} onChange={(e) => setAllDays(e.target.checked)} />
                Für alle {days.length} Tage eintragen
              </label>
              <p className="text-[11px] text-slate-500">
                Personen per <strong>Drag &amp; Drop</strong> in die Liste ziehen (Mehrfachauswahl per
                Häkchen) oder mit + hinzufügen.
              </p>
            </div>
            <ul className="divide-y divide-slate-100 max-h-[55vh] overflow-y-auto" data-testid="pool-list">
              {filteredPool.length === 0 && (
                <li className="p-4 text-xs text-slate-500 text-center">
                  {pool.length === 0 ? "Noch keine Stammdaten – Liste importieren." : "Alle passenden Personen sind eingetragen."}
                </li>
              )}
              {filteredPool.map((p) => (
                <li
                  key={p.id}
                  draggable
                  onDragStart={(e) => onDragStartPerson(e, p.id)}
                  data-testid={`pool-${p.lastName}`}
                  className={`flex items-center gap-2 px-3 py-2 cursor-grab active:cursor-grabbing hover:bg-slate-50 ${
                    picked.has(p.id) ? "bg-blue-50" : ""
                  }`}
                >
                  <GripVertical className="h-4 w-4 text-slate-300 shrink-0" />
                  <input
                    type="checkbox"
                    checked={picked.has(p.id)}
                    onChange={(e) =>
                      setPicked((prev) => {
                        const n = new Set(prev);
                        if (e.target.checked) n.add(p.id);
                        else n.delete(p.id);
                        return n;
                      })
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {p.lastName}, {p.firstName}
                      {p.hasLicense && <Award className="inline h-3.5 w-3.5 text-purple-600 ml-1" />}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.age} J. · {p.zip} {p.city}
                      {p.consentMissing && <span className="text-amber-700"> · Einwilligung offen</span>}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    title="Als Teilnehmer/in hinzufügen"
                    onClick={() => add([p.id], p.hasLicense && p.age >= 16 ? "SUPERVISOR" : "PARTICIPANT")}
                    className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            {picked.size > 0 && (
              <div className="p-3 border-t border-slate-200 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add(Array.from(picked), "PARTICIPANT")}
                  className="flex-1 rounded-lg bg-blue-600 px-2 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {picked.size} als Teilnehmende
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add(Array.from(picked), "SUPERVISOR")}
                  className="flex-1 rounded-lg bg-purple-600 px-2 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  als Betreuende
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Tagesliste mit Drop-Zonen */}
        <section className={`${isLocked ? "lg:col-span-12" : "lg:col-span-8"} space-y-4`}>
          {feedback && (
            <p
              className={`text-sm px-3 py-2 rounded-xl border ${
                feedback.type === "ok"
                  ? "text-green-800 bg-green-50 border-green-200"
                  : "text-red-700 bg-red-50 border-red-200"
              }`}
            >
              {feedback.msg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">
              Tagesliste {formatDay(selectedDate)} — {dayRows.length} Personen
            </h3>
            {unsignedToday.length > 0 && (
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setSignQueue(unsignedToday)}
                data-testid="start-sign-round"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-40"
              >
                <PlayCircle className="h-4 w-4" />
                Unterschriften-Runde starten ({unsignedToday.length})
              </button>
            )}
          </div>

          {(["SUPERVISOR", "PARTICIPANT"] as Role[]).map((role) => {
            const list = dayRows.filter((r) => r.participantType === role);
            return (
              <div
                key={role}
                onDragOver={(e) => {
                  if (isLocked) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  setDropTarget(role);
                }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={(e) => onDropZone(e, role)}
                data-testid={`dropzone-${role}`}
                className={`rounded-2xl border bg-white shadow-sm overflow-hidden transition-colors ${
                  dropTarget === role ? "border-blue-600 ring-2 ring-blue-200 bg-blue-50/40" : "border-slate-200"
                }`}
              >
                <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800">
                    {role === "SUPERVISOR" ? "Betreuende / Übungsleitende" : "Teilnehmende"} ({list.length})
                  </span>
                  {!isLocked && <span className="text-[11px] text-slate-400">Hierher ziehen ↓</span>}
                </div>
                {list.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {isLocked ? "Keine Einträge." : "Personen aus den Stammdaten oder eine Excel/PDF-Datei hierher ziehen."}
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {list.map((row) => (
                      <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div>
                          <span className="font-medium text-slate-900">
                            {row.lastName}, {row.firstName}
                          </span>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {row.subsidyEligible
                              ? `Förderfähig (${row.subsidyRate.replace(".", ",")} €)`
                              : row.participantType === "SUPERVISOR"
                              ? "Zählt für Betreuungsschlüssel"
                              : "Nicht förderfähig (Alter)"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {row.signatureHashPreview ? (
                            <span className="inline-flex items-center gap-1.5 rounded-xl bg-green-50 border border-green-200 px-3 py-1.5 text-xs font-medium text-green-800">
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                              Unterschrieben
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() => setSignQueue([row])}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-40 cursor-pointer"
                              >
                                <PenLine className="h-3.5 w-3.5" />
                                Unterschreiben
                              </button>
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() => handleRemove(row.id)}
                                  title="Eintrag entfernen"
                                  className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Import-Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Teilnehmerliste importieren</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ImportWizard eventId={eventId} eventDays={days} onClose={() => setShowImport(false)} />
          </div>
        </div>
      )}

      {/* Unterschriften-Runde (Tablet wird herumgereicht) */}
      {signQueue.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Eigenhändige Unterschrift</h3>
                <p className="text-xs text-slate-500">
                  {formatDay(signQueue[0]!.date)} · noch {signQueue.length} offen
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSignQueue([]);
                  router.refresh();
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 flex gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
              Mit der Unterschrift bestätigt {signQueue[0]!.firstName} die Teilnahme an der Maßnahme. Die
              Unterschrift wird verschlüsselt gespeichert und nur in den Förderantrag eingefügt.
            </p>
            <SignatureCanvas
              key={signQueue[0]!.id}
              attendanceId={signQueue[0]!.id}
              eventId={eventId}
              participantId={signQueue[0]!.participantId}
              participantName={`${signQueue[0]!.firstName} ${signQueue[0]!.lastName}`}
              eventDate={signQueue[0]!.date}
              onSuccess={() => {
                setTimeout(() => {
                  setSignQueue((prev) => {
                    const rest = prev.slice(1);
                    if (rest.length === 0) router.refresh();
                    return rest;
                  });
                }, 700);
              }}
            />
            {signQueue.length > 1 && (
              <button
                type="button"
                onClick={() => setSignQueue((prev) => [...prev.slice(1), prev[0]!])}
                className="w-full text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Überspringen – nächste Person: {signQueue[1]!.firstName} {signQueue[1]!.lastName}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
