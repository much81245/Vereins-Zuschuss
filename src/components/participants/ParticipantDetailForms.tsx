// src/components/participants/ParticipantDetailForms.tsx
"use client";

import { useActionState } from "react";
import { ShieldCheck, Award, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  grantGuardianConsent,
  addParticipantLicense,
  type ParticipantActionState,
} from "@/actions/participant.actions";
import {
  badgeClasses,
  buttonClasses,
  inputClasses,
  panelClasses,
  selectClasses,
} from "@/components/ui/primitives";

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
    <form action={formAction} className={`${panelClasses} p-6 space-y-4`}>
      <input type="hidden" name="participantId" value={participantId} />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-muted" strokeWidth={1.75} />
          <h2 className="text-sm font-semibold text-fg">
            U16-Einwilligungserklärung (DSGVO)
          </h2>
        </div>
        <span className={badgeClasses(currentStatus === "GRANTED" ? "success" : "warning")}>
          {currentStatus === "GRANTED" ? "Erteilt" : "Ausstehend"}
        </span>
      </div>

      {state?.error && (
        <p className="flex items-center gap-2 text-sm text-danger bg-danger/10 border border-danger/25 px-3 py-2 rounded-md">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="flex items-center gap-2 text-sm text-success bg-success/10 border border-success/25 px-3 py-2 rounded-md">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} />
          Einwilligung mit SHA-256-Nachweis gespeichert.
        </p>
      )}

      <div className="space-y-1">
        <label className="block text-sm font-medium text-fg">
          Name des Erziehungsberechtigten *
        </label>
        <input
          name="guardianName"
          type="text"
          required
          defaultValue={currentGuardian ?? ""}
          placeholder="z. B. Anna Müller"
          className={inputClasses}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("primary", "w-full")}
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
    <form action={formAction} className={`${panelClasses} p-6 space-y-4`}>
      <input type="hidden" name="participantId" value={participantId} />

      <div className="flex items-center gap-2">
        <Award className="size-4 text-muted" strokeWidth={1.75} />
        <h2 className="text-sm font-semibold text-fg">
          Qualifikation / Lizenz hinzufügen
        </h2>
      </div>

      {state?.error && (
        <p className="flex items-center gap-2 text-sm text-danger bg-danger/10 border border-danger/25 px-3 py-2 rounded-md">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="flex items-center gap-2 text-sm text-success bg-success/10 border border-success/25 px-3 py-2 rounded-md">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} />
          Lizenz hinzugefügt!
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">Lizenztyp *</label>
          <select name="type" required className={`${selectClasses} w-full`}>
            <option value="JULEICA">Juleica</option>
            <option value="UEBUNGSLEITER_C">Übungsleiter C</option>
            <option value="TRAINER_C">Trainer C</option>
            <option value="TRAINER_B">Trainer B</option>
            <option value="FIRST_AID">Erste-Hilfe-Nachweis</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Lizenznummer (optional)
          </label>
          <input
            name="licenseNumber"
            type="text"
            placeholder="z. B. JLC-2026-..."
            className={inputClasses}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">Ausgestellt am *</label>
          <input name="issuedAt" type="date" required className={inputClasses} />
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Gültig bis (optional)
          </label>
          <input name="expiresAt" type="date" className={inputClasses} />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("secondary", "w-full")}
      >
        {isPending ? "Speichert…" : "Lizenz speichern"}
      </button>
    </form>
  );
}
