// src/components/guide/GuidelineMonitorButton.tsx
"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { checkGuidelines } from "@/actions/guideline.actions";

export function GuidelineMonitorButton() {
  const [pending, start] = useTransition();
  const [info, setInfo] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await checkGuidelines();
            if (res.error) setInfo(res.error);
            else {
              const changed = res.results?.filter((r) => r.status === "changed").length ?? 0;
              const errors = res.results?.filter((r) => r.status === "error").length ?? 0;
              setInfo(`${res.results?.length ?? 0} Quellen geprüft · ${changed} geändert · ${errors} nicht erreichbar`);
            }
          })
        }
        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
      >
        <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
        {pending ? "Quellen werden geprüft…" : "Jetzt auf Änderungen prüfen"}
      </button>
      {info && <span className="text-xs text-slate-600">{info}</span>}
    </div>
  );
}
