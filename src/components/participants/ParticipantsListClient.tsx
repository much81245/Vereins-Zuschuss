// src/components/participants/ParticipantsListClient.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShieldCheck, ShieldAlert, Award, ChevronRight } from "lucide-react";

export interface ParticipantListItem {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  zip: string;
  city: string;
  municipalityType: string;
  consentStatus: string | null;
  licenseCount: number;
}

function getMunicipalityBadge(type: string) {
  if (type === "STADT_MUENCHEN") {
    return (
      <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
        MSJ (München)
      </span>
    );
  }
  if (type === "LANDKREIS") {
    return (
      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
        KJR (Landkreis)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
      Sonstige
    </span>
  );
}

export function ParticipantsListClient({
  participants,
}: {
  participants: ParticipantListItem[];
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filtered = participants.filter((p) => {
    if (!q) return true;
    return (
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
      p.zip.includes(q) ||
      p.city.toLowerCase().includes(q)
    );
  });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Schnellsuche nach Name, PLZ oder Ort…"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
          />
        </div>
        <span className="text-xs font-medium text-slate-500 shrink-0">
          {filtered.length} von {participants.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Keine passenden Einträge gefunden.
        </div>
      ) : (
        <ul className="divide-y divide-slate-200">
          {filtered.map((p) => (
            <li key={p.id}>
              <Link
                href={`/participants/${p.id}`}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {p.lastName}, {p.firstName}
                    </p>
                    {getMunicipalityBadge(p.municipalityType)}
                    {p.licenseCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700 border border-purple-200">
                        <Award className="h-3 w-3" />
                        Lizenz ({p.licenseCount})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Geb. {p.dateOfBirth} · {p.zip} {p.city}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {p.consentStatus === "GRANTED" && (
                    <span
                      title="U16-Einwilligung liegt vor"
                      className="inline-flex items-center gap-1 text-xs font-medium text-green-700"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span className="hidden sm:inline">Einwilligung OK</span>
                    </span>
                  )}
                  {p.consentStatus === "PENDING" && (
                    <span
                      title="U16-Einwilligung fehlt noch"
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      <span className="hidden sm:inline">Einwilligung offen</span>
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
