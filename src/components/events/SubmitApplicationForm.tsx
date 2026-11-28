// src/components/events/SubmitApplicationForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, CheckCircle2, Loader2, PenLine } from "lucide-react";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";
import { submitApplication } from "@/actions/application.actions";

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
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-900 flex gap-3">
        <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
        <div>
          <p className="font-semibold">Antrag unterschrieben und eingereicht</p>
          <p className="text-sm mt-1">{done}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div>
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <PenLine className="h-5 w-5 text-blue-600" />
          Antrag elektronisch unterschreiben & versenden
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Die Vereinsvertretung bestätigt die Richtigkeit der Angaben. Danach wird die Maßnahme
          gesperrt, der Datensatz versiegelt (SHA-256) und das PDF an den Förderträger gesendet.
        </p>
      </div>

      {!canSubmit && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">Noch nicht einreichbar:</p>
          <ul className="list-disc pl-5 mt-1">
            {blockingReasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm text-slate-700">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            name="submitterName"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="text-sm text-slate-700">
          Funktion im Verein
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            name="submitterRole"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="text-sm text-slate-700">
          Empfänger (Förderträger)
          <input
            type="email"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            name="recipientEmail"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </label>
      </div>

      {signature ? (
        <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={signature} alt="Unterschrift" className="h-16 object-contain" />
          <button
            type="button"
            onClick={() => setSignature(null)}
            className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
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

      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          name="confirmed"
          className="mt-1"
        />
        Ich bestätige die Richtigkeit und Vollständigkeit der Angaben und bin berechtigt, den Verein
        bei diesem Antrag zu vertreten.
      </label>

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>
      )}

      <button
        type="button"
        disabled={!canSubmit || !signature || !confirmed || busy}
        onClick={submit}
        data-testid="submit-application"
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Unterschreiben & Antrag einreichen
      </button>
    </div>
  );
}
