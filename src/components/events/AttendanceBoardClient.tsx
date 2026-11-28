// src/components/events/AttendanceBoardClient.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  UserPlus,
  PenLine,
  CheckCircle2,
  Trash2,
  X,
  Award,
} from "lucide-react";
import {
  addAttendanceEntry,
  removeAttendanceEntry,
} from "@/actions/event.actions";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";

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

interface SearchHit {
  id: string;
  firstName: string;
  lastName: string;
  zip: string;
  city: string;
  municipalityType: string;
  hasValidLicense: boolean;
}

export function AttendanceBoardClient({
  eventId,
  defaultDate,
  isLocked,
  rows,
}: {
  eventId: string;
  defaultDate: string;
  isLocked: boolean;
  rows: AttendanceRowItem[];
}) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [roleToAdd, setRoleToAdd] = useState<"PARTICIPANT" | "SUPERVISOR">(
    "PARTICIPANT"
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [signingRow, setSigningRow] = useState<AttendanceRowItem | null>(null);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 1) {
      setSearchResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/participants/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = await res.json();
          setSearchResults(json.results ?? []);
        }
      } catch {
        // abgebrochen
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  async function handleAdd(participantId: string) {
    setBusy(true);
    setFeedback(null);
    const res = await addAttendanceEntry({
      eventId,
      participantId,
      participantType: roleToAdd,
      date: selectedDate,
    });
    setBusy(false);
    if (res.error) {
      setFeedback(res.error);
    } else {
      setSearchQuery("");
      setSearchResults([]);
      router.refresh();
    }
  }

  async function handleRemove(attendanceId: string) {
    setBusy(true);
    const res = await removeAttendanceEntry(eventId, attendanceId);
    setBusy(false);
    if (res.error) {
      setFeedback(res.error);
    } else {
      router.refresh();
    }
  }

  const dayRows = rows.filter((r) => r.date === selectedDate);

  return (
    <div className="space-y-6">
      {/* Fast-Search Hinzufügen-Leiste */}
      {!isLocked && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600" />
              Person zur Tagesliste hinzufügen
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <select
                value={roleToAdd}
                onChange={(e) =>
                  setRoleToAdd(e.target.value as "PARTICIPANT" | "SUPERVISOR")
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="PARTICIPANT">Teilnehmer/in</option>
                <option value="SUPERVISOR">Betreuer/in</option>
              </select>
            </div>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Fast-Search: Name eintippen, um aus Stammdaten hinzuzufügen…"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          {searchResults.length > 0 && (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white max-h-60 overflow-y-auto">
              {searchResults.map((hit) => (
                <li
                  key={hit.id}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {hit.lastName}, {hit.firstName}
                      {hit.hasValidLicense && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-purple-700 font-normal">
                          <Award className="h-3 w-3" /> Lizenz
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {hit.zip} {hit.city}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAdd(hit.id)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    + Hinzufügen
                  </button>
                </li>
              ))}
            </ul>
          )}

          {feedback && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl border border-red-200">
              {feedback}
            </p>
          )}
        </div>
      )}

      {/* Tages-Anwesenheitsliste */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">
            Tagesliste ({selectedDate}) — {dayRows.length} Personen
          </h3>
        </div>

        {dayRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Für das gewählte Datum sind noch keine Personen eingetragen.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {dayRows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {row.lastName}, {row.firstName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        row.participantType === "SUPERVISOR"
                          ? "bg-purple-50 text-purple-700 border border-purple-200"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {row.participantType === "SUPERVISOR"
                        ? "Betreuer/in"
                        : "Teilnehmer/in"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {row.subsidyEligible
                      ? `Förderfähig (${row.subsidyRate} €)`
                      : row.participantType === "SUPERVISOR"
                      ? "Zählt für Betreuungsschlüssel"
                      : "Nicht förderfähig (Alter außerhalb 6–23)"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {row.signatureHashPreview ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-green-50 border border-green-200 px-3 py-1.5 text-xs font-medium text-green-800">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      Signiert ({row.signatureHashPreview}…)
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => setSigningRow(row)}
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

      {/* Touch-Signatur Modal */}
      {signingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Rechtssichere Touch-Unterschrift
              </h3>
              <button
                type="button"
                onClick={() => setSigningRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <SignatureCanvas
              attendanceId={signingRow.id}
              eventId={eventId}
              participantId={signingRow.participantId}
              participantName={`${signingRow.firstName} ${signingRow.lastName}`}
              eventDate={signingRow.date}
              onSuccess={() => {
                setTimeout(() => {
                  setSigningRow(null);
                  router.refresh();
                }, 900);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
