// src/components/events/SubmitApplicationForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, CheckCircle2, PenLine } from "lucide-react";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";
import { submitApplication } from "@/actions/application.actions";
import { buttonClasses, inputClasses, panelClasses } from "@/components/ui/primitives";

export function SubmitApplicationForm({
  eventId,
  defaultName,
  defaultRole,
  defaultRecipient,
  canSubmit,
  blockingReasons,
}: {
  eventId: string;
  defaultName: string;
  defaultRole: string;
  defaultRecipient: string;
  canSubmit: boolean;
  blockingReasons: string[];
}) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [role, setRole] = useState(defaultRole);
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [confirmed, setConfirmed] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit() {
    if (!signature) return;
    setBusy(true);
    setError(null);
    const res = await submitApplication({
      eventId,
      submitterName: name,
      submitterRole: role,
      recipientEmail: recipient,
      signatureDataUrl: signature,
      confirmed: confirmed as true,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setDone(res.mailInfo ?? "Antrag eingereicht.");
    router.refresh();
  }

  if (done) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/10 p-6 text-fg flex gap-3">
        <CheckCircle2 className="size-5 text-success shrink-0" strokeWidth={1.75} />
        <div>
          <p className="text-sm font-semibold">Antrag unterschrieben und eingereicht</p>
          <p className="text-sm text-muted mt-1">{done}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${panelClasses} p-6 space-y-4`}>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
          <PenLine className="size-4 text-muted" strokeWidth={1.75} />
          Antrag elektronisch unterschreiben &amp; versenden
        </h2>
        <p className="text-sm text-muted">
          Die Vereinsvertretung bestätigt die Richtigkeit der Angaben. Danach wird die Maßnahme
          gesperrt, der Datensatz versiegelt (SHA-256) und das PDF an den Förderträger gesendet.
        </p>
      </div>

      {!canSubmit && (
        <div className="rounded-md border border-danger/25 bg-danger/10 p-3 text-sm text-danger">
          <p className="font-semibold">Noch nicht einreichbar:</p>
          <ul className="list-disc pl-5 mt-1 text-xs">
            {blockingReasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium text-fg space-y-1 block">
          <span>Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            name="submitterName"
            className={inputClasses}
          />
        </label>
        <label className="text-sm font-medium text-fg space-y-1 block">
          <span>Funktion im Verein</span>
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            name="submitterRole"
            className={inputClasses}
          />
        </label>
        <label className="text-sm font-medium text-fg space-y-1 block">
          <span>Empfänger (Förderträger)</span>
          <input
            type="email"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            name="recipientEmail"
            className={inputClasses}
          />
        </label>
      </div>

      {signature ? (
        <div className="rounded-md border border-border bg-subtle p-3 flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={signature}
            alt="Unterschrift"
            className="h-16 object-contain bg-white rounded-sm px-2"
          />
          <button
            type="button"
            onClick={() => setSignature(null)}
            className={buttonClasses("ghost", "text-xs")}
          >
            Neu unterschreiben
          </button>
        </div>
      ) : (
        <SignatureCanvas
          mode="capture"
          participantName={name || "Vereinsvertretung"}
          badge="wird in den Antrag eingesetzt"
          submitLabel="Unterschrift übernehmen"
          onCapture={({ imageDataUrl }) => setSignature(imageDataUrl)}
        />
      )}

      <label className="flex items-start gap-2 text-sm text-fg cursor-pointer">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          name="confirmed"
          className="mt-1 accent-accent"
        />
        <span>
          Ich bestätige die Richtigkeit und Vollständigkeit der Angaben und bin berechtigt, den
          Verein bei diesem Antrag zu vertreten.
        </span>
      </label>

      {error && (
        <p className="text-sm text-danger bg-danger/10 border border-danger/25 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={!canSubmit || !signature || !confirmed || busy}
        onClick={submit}
        data-testid="submit-application"
        className={buttonClasses("primary", "w-full")}
      >
        <Send className="size-4" strokeWidth={1.75} />
        {busy ? "Wird eingereicht…" : "Unterschreiben & Antrag einreichen"}
      </button>
    </div>
  );
}
