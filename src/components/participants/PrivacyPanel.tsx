// src/components/participants/PrivacyPanel.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { deleteParticipantData } from "@/actions/participant.actions";
import { buttonClasses, panelClasses } from "@/components/ui/primitives";

export function PrivacyPanel({ participantId, name }: { participantId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className={`${panelClasses} p-6 space-y-4`}>
      <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
        <ShieldCheck className="size-4 text-muted" strokeWidth={1.75} />
        Datenschutz (DSGVO)
      </h2>
      <div className="flex flex-wrap gap-2">
        <a
          href={`/api/participants/${participantId}/export`}
          className={buttonClasses("secondary")}
        >
          <Download className="size-4" strokeWidth={1.75} />
          Datenauskunft (Art. 15/20)
        </a>
        {!confirm ? (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className={buttonClasses("destructive")}
          >
            <Trash2 className="size-4" strokeWidth={1.75} />
            Daten löschen (Art. 17)
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteParticipantData(participantId);
                if (res.error) setError(res.error);
                else router.push("/participants");
              })
            }
            className={buttonClasses("destructive", "border-danger bg-danger/10 hover:bg-danger/20")}
          >
            <Trash2 className="size-4" strokeWidth={1.75} />
            {name} endgültig löschen?
          </button>
        )}
      </div>
      {error && (
        <p className="text-sm text-danger bg-danger/10 border border-danger/25 rounded-md px-3 py-2">
          {error}
        </p>
      )}
      <p className="text-xs text-muted">
        Personen in bereits eingereichten Anträgen unterliegen der Aufbewahrungspflicht und werden
        erst nach Fristablauf gelöscht.
      </p>
    </div>
  );
}
