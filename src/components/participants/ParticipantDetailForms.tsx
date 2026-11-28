// src/components/participants/ParticipantDetailForms.tsx
"use client";

import { useActionState } from "react";
import { ShieldCheck, Award, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  grantGuardianConsent,
  addParticipantLicense,
  type ParticipantActionState,
} from "@/actions/participant.actions";

export function ConsentForm({
  participantId,
  currentStatus,
  currentGuardian,
}: {
  participantId: string;
  currentStatus: string | null;
  currentGuardian: string | null;
}) {
  const [state, formAction, isPending] = useActionState<
    ParticipantActionState | undefined,
    FormData
  >(grantGuardianConsent, undefined);

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
    >
      <input type="hidden" name="participantId" value={participantId} />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-slate-900">
            U16-Einwilligungserklärung (DSGVO)
          </h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            currentStatus === "GRANTED"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-amber-50 text-amber-700 border border-amber-200"
          }`}
        >
          {currentStatus === "GRANTED" ? "Erteilt" : "Ausstehend"}
        </span>
      </div>

      {state?.error && (
        <p className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="flex items-center gap-2 text-sm text-green-700 bg-green-50 px-3 py-2 rounded-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Einwilligung mit SHA-256-Nachweis gespeichert.
        </p>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Name des Erziehungsberechtigten *
        </label>
        <input
          name="guardianName"
          type="text"
          required
          defaultValue={currentGuardian ?? ""}
          placeholder="z. B. Anna Müller"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {isPending ? "Speichert…" : "Einwilligung dokumentieren"}
      </button>
    </form>
  );
}

export function LicenseForm({ participantId }: { participantId: string }) {
  const [state, formAction, isPending] = useActionState<
    ParticipantActionState | undefined,
    FormData
  >(addParticipantLicense, undefined);

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
    >
      <input type="hidden" name="participantId" value={participantId} />

      <div className="flex items-center gap-2">
        <Award className="h-5 w-5 text-purple-600" />
        <h2 className="font-semibold text-slate-900">
          Qualifikation / Lizenz hinzufügen
        </h2>
      </div>

      {state?.error && (
        <p className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="flex items-center gap-2 text-sm text-green-700 bg-green-50 px-3 py-2 rounded-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Lizenz hinzugefügt!
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Lizenztyp *
          </label>
          <select
            name="type"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="JULEICA">Juleica</option>
            <option value="UEBUNGSLEITER_C">Übungsleiter C</option>
            <option value="TRAINER_C">Trainer C</option>
            <option value="TRAINER_B">Trainer B</option>
            <option value="FIRST_AID">Erste-Hilfe-Nachweis</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Lizenznummer (optional)
          </label>
          <input
            name="licenseNumber"
            type="text"
            placeholder="z. B. JLC-2026-..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Ausgestellt am *
          </label>
          <input
            name="issuedAt"
            type="date"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Gültig bis (optional)
          </label>
          <input
            name="expiresAt"
            type="date"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {isPending ? "Speichert…" : "Lizenz speichern"}
      </button>
    </form>
  );
}
