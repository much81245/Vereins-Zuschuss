// src/components/participants/RemoteConsentClient.tsx
"use client";

import { useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { submitConsentByToken } from "@/actions/participant.actions";
import { buttonClasses, inputClasses } from "@/components/ui/primitives";

export function RemoteConsentClient({
  token,
  childName,
  clubName,
}: {
  token: string;
  childName: string;
  clubName: string;
}) {
  const [guardianName, setGuardianName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    const res = await submitConsentByToken(token, guardianName);
    setBusy(false);
    if (res.error) setError(res.error);
    else setDone(true);
  }

  if (done) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/10 p-6 space-y-2">
        <div className="flex items-center gap-2 text-success">
          <CheckCircle2 className="size-5 shrink-0" strokeWidth={1.75} />
          <h2 className="text-sm font-semibold text-fg">Einwilligung gespeichert</h2>
        </div>
        <p className="text-sm text-muted">
          Vielen Dank, {guardianName}. Die DSGVO-Einwilligung für {childName} ({clubName}) wurde
          dokumentiert. Dieser Einmal-Link ist ab sofort ungültig.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-md bg-subtle border border-border p-3 text-xs text-muted flex gap-2">
        <ShieldCheck className="size-4 text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
        <span>
          Ich willige ein, dass {clubName} die erforderlichen Daten von{" "}
          <strong className="font-semibold text-fg">{childName}</strong> zur Teilnahme an
          Vereinsmaßnahmen und zur Beantragung öffentlicher Zuschüsse (MSJ/KJR/BSJ) verarbeiten
          darf (Art. 8 DSGVO). Ein Widerruf ist jederzeit beim Verein möglich.
        </span>
      </div>

      {error && (
        <p className="text-sm text-danger bg-danger/10 border border-danger/25 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <label className="block text-sm font-medium text-fg space-y-1">
        <span>Vollständiger Name des Erziehungsberechtigten *</span>
        <input
          type="text"
          required
          minLength={2}
          value={guardianName}
          onChange={(e) => setGuardianName(e.target.value)}
          placeholder="Vor- und Nachname"
          className={inputClasses}
        />
      </label>

      <label className="flex items-start gap-2 text-sm text-fg cursor-pointer">
        <input
          type="checkbox"
          required
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1 accent-accent"
        />
        <span>Ich bestätige als Erziehungsberechtigte/r die oben genannte Einwilligung.</span>
      </label>

      <button
        type="submit"
        disabled={busy || !confirmed || guardianName.trim().length < 2}
        className={buttonClasses("primary", "w-full")}
      >
        {busy ? "Wird gespeichert…" : "Einwilligung verbindlich abgeben"}
      </button>
    </form>
  );
}
