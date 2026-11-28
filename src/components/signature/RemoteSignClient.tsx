// src/components/signature/RemoteSignClient.tsx
"use client";

import { useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";
import { recordSignatureByToken } from "@/actions/signature.actions";

export function RemoteSignClient({
  token,
  participantName,
  eventTitle,
  clubName,
}: {
  token: string;
  participantName: string;
  eventTitle: string;
  clubName: string;
}) {
  const [done, setDone] = useState<{ hashPreview?: string; signedAt?: string } | null>(null);

  if (done) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/10 p-6 space-y-2">
        <div className="flex items-center gap-2 text-success">
          <CheckCircle2 className="size-5 shrink-0" strokeWidth={1.75} />
          <h2 className="text-sm font-semibold text-fg">Unterschrift gespeichert</h2>
        </div>
        <p className="text-sm text-muted">
          Vielen Dank, {participantName}. Deine Teilnahme an „{eventTitle}“ ({clubName}) wurde
          bestätigt. Dieser Einmal-Link ist ab sofort ungültig.
        </p>
        {done.hashPreview && (
          <p className="text-xs text-muted pt-1">
            Prüf-Hash:{" "}
            <code className="font-mono bg-surface border border-border px-2 py-0.5 rounded-sm text-fg">
              {done.hashPreview}
            </code>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted bg-subtle rounded-md p-3 flex gap-2 border border-border">
        <ShieldCheck className="size-4 text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
        <span>
          Mit deiner Unterschrift bestätigst du die Teilnahme an „{eventTitle}“. Das
          Unterschriftsbild wird verschlüsselt gespeichert und ausschließlich für den Förderantrag
          verwendet. Nach dem Absenden wird dieser Link ungültig.
        </span>
      </p>

      <SignatureCanvas
        mode="remote"
        participantName={participantName}
        badge="Einmal-Link · verschlüsselt"
        onRemoteSubmit={(data) => recordSignatureByToken(token, data)}
        onSuccess={(res) => setDone({ hashPreview: res.hashPreview, signedAt: res.signedAt })}
      />
    </div>
  );
}
