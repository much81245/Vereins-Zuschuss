// src/components/participants/NewParticipantForm.tsx
"use client";

import { useActionState, useState } from "react";
import { UserPlus, AlertCircle, CheckCircle2, ShieldAlert } from "lucide-react";
import {
  createParticipant,
  type ParticipantActionState,
} from "@/actions/participant.actions";

function checkIsUnder16(dobStr: string): boolean {
  if (!dobStr) return false;
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return false;
  const now = new Date();
  const age =
    now.getFullYear() -
    dob.getFullYear() -
    (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  return age < 16;
}

export function NewParticipantForm() {
  const [state, formAction, isPending] = useActionState<
    ParticipantActionState | undefined,
    FormData
  >(createParticipant, undefined);

  const [dob, setDob] = useState("");
  const u16 = checkIsUnder16(dob);

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
    >
      <div className="flex items-center gap-2">
        <UserPlus className="h-5 w-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-slate-900">
          Person neu erfassen
        </h2>
      </div>

      {state?.error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {state?.success && (
        <div className="flex items-center gap-2 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Teilnehmer erfolgreich in den Stammdaten gespeichert!</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Vorname *
          </label>
          <input
            name="firstName"
            type="text"
            required
            placeholder="Lisa"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Nachname *
          </label>
          <input
            name="lastName"
            type="text"
            required
            placeholder="Müller"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Geburtsdatum *
          </label>
          <input
            name="dateOfBirth"
            type="date"
            required
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            E-Mail (optional)
          </label>
          <input
            name="email"
            type="email"
            placeholder="lisa@beispiel.de"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Straße & Hausnummer *
        </label>
        <input
          name="street"
          type="text"
          required
          placeholder="Musterweg 5"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            PLZ *
          </label>
          <input
            name="zip"
            type="text"
            required
            maxLength={5}
            placeholder="80331"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <div className="col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Ort *
          </label>
          <input
            name="city"
            type="text"
            required
            placeholder="München"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      {u16 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-2 text-amber-800 text-sm font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              U16-Hinweis (DSGVO): Für Kinder unter 16 Jahren ist die Einwilligung
              eines Erziehungsberechtigten erforderlich.
            </span>
          </div>
          <div>
            <label className="block text-xs font-medium text-amber-900 mb-1">
              Name des Erziehungsberechtigten
            </label>
            <input
              name="guardianName"
              type="text"
              placeholder="z. B. Anna Müller"
              className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-amber-900 cursor-pointer">
            <input
              name="consentGranted"
              type="checkbox"
              className="h-4 w-4 rounded border-amber-400 text-blue-600"
            />
            <span>Schriftliche Einwilligungserklärung liegt dem Verein vor</span>
          </label>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <UserPlus className="h-4 w-4" />
        {isPending ? "Wird gespeichert…" : "In Stammdaten speichern"}
      </button>
    </form>
  );
}
