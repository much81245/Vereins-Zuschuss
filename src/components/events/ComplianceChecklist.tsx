// src/components/events/ComplianceChecklist.tsx
import { CheckCircle2, AlertTriangle, XCircle, ClipboardCheck } from "lucide-react";
import type { ComplianceResult } from "@/lib/subsidy/compliance";

export function ComplianceChecklist({
  result,
  compact = false,
  layout = "list",
}: {
  result: ComplianceResult;
  compact?: boolean;
  layout?: "list" | "grid";
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-blue-600" />
          Antrags-Check · {result.program.shortName}
        </h2>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            result.readyToSubmit
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {result.readyToSubmit
            ? result.warnings > 0
              ? `Einreichbar · ${result.warnings} Hinweis(e)`
              : "Bereit zur Einreichung"
            : `${result.errors} Punkt(e) offen`}
        </span>
      </div>
      <ul className={layout === "grid" ? "grid sm:grid-cols-2 lg:grid-cols-3 divide-slate-100" : "divide-y divide-slate-100"}>
        {result.checks.map((c) => (
          <li key={c.id} className={`px-5 py-3 flex items-start gap-3 ${layout === "grid" ? "border-b border-slate-100" : ""}`}>
            {c.status === "ok" ? (
              <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
            ) : c.status === "warn" ? (
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">{c.label}</p>
              {!compact || c.status !== "ok" ? (
                <p className="text-xs text-slate-500 mt-0.5">{c.detail}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
