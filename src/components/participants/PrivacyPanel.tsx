// src/components/participants/PrivacyPanel.tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { deleteParticipantData } from "@/actions/participant.actions";

export function PrivacyPanel({ participantId, name }: { participantId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <h2 className="font-semibold text-slate-900 flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-blue-600" />
        Datenschutz (DSGVO)
      </h2>
      <div className="flex flex-wrap gap-2">
        <a
          href={`/api/participants/${participantId}/export`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Datenauskunft (Art. 15/20)
        </a>
        {!confirm ? (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {name} endgültig löschen?
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
      <p className="text-xs text-slate-500">
        Personen in bereits eingereichten Anträgen unterliegen der Aufbewahrungspflicht und werden
        erst nach Fristablauf gelöscht.
      </p>
    </div>
  );
}
