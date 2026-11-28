// src/components/guide/GuidelineMonitorButton.tsx
"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { checkGuidelines } from "@/actions/guideline.actions";
import { buttonClasses } from "@/components/ui/primitives";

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
              setInfo(
                `${res.results?.length ?? 0} Quellen geprüft · ${changed} geändert · ${errors} nicht erreichbar`
              );
            }
          })
        }
        className={buttonClasses("primary")}
      >
        <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} strokeWidth={1.75} />
        {pending ? "Quellen werden geprüft…" : "Jetzt auf Änderungen prüfen"}
      </button>
      {info && <span className="text-xs text-muted tabular-nums">{info}</span>}
    </div>
  );
}
