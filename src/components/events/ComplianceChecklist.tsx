// src/components/events/ComplianceChecklist.tsx
"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ClipboardCheck,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { ComplianceResult } from "@/lib/subsidy/compliance";
import { badgeClasses, buttonClasses, cn, panelClasses } from "@/components/ui/primitives";

const STATUS_ORDER = { ok: 0, warn: 1, error: 2 } as const;

export function ComplianceChecklist({
  result,
  compact = false,
  layout = "list",
}: {
  result: ComplianceResult;
  compact?: boolean;
  layout?: "list" | "grid";
}) {
  const [expanded, setExpanded] = useState(!compact);
  const sortedChecks = [...result.checks].sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
  );
  const openLabels = sortedChecks
    .filter((c) => c.status === "error")
    .map((c) => c.label);

  const badgeText = result.readyToSubmit
    ? result.warnings > 0
      ? `Einreichbar · ${result.warnings} Hinweis(e)`
      : "Bereit zur Einreichung"
    : `${result.errors} Punkt(e) offen`;

  const headerContent = (
    <>
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
          <ClipboardCheck className="size-4 text-muted shrink-0" strokeWidth={1.75} />
          <span>Antrags-Check · {result.program.shortName}</span>
        </h2>
        <span className={badgeClasses(result.readyToSubmit ? "success" : "danger")}>
          {badgeText}
        </span>
        {compact && !expanded && openLabels.length > 0 && (
          <span className="text-xs text-muted truncate">
            Offen: {openLabels.slice(0, 3).join(", ")}
            {openLabels.length > 3 ? ` (+${openLabels.length - 3})` : ""}
          </span>
        )}
      </div>

      {compact && (
        <span className={buttonClasses("ghost", "text-xs")}>
          {expanded ? "Ausblenden" : "Details anzeigen"}
          {expanded ? (
            <ChevronUp className="size-4" strokeWidth={1.75} />
          ) : (
            <ChevronDown className="size-4" strokeWidth={1.75} />
          )}
        </span>
      )}
    </>
  );

  return (
    <div className={`${panelClasses} overflow-hidden`}>
      {compact ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-subtle transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        >
          {headerContent}
        </button>
      ) : (
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          {headerContent}
        </div>
      )}

      {expanded && (
        <ul
          className={cn(
            "border-t border-border",
            layout === "grid"
              ? "grid sm:grid-cols-2 lg:grid-cols-3"
              : "divide-y divide-border"
          )}
        >
          {sortedChecks.map((c) => (
            <li
              key={c.id}
              className={cn(
                "px-4 py-3 flex items-start gap-3",
                layout === "grid" && "border-b border-border"
              )}
            >
              {c.status === "ok" ? (
                <CheckCircle2
                  className="size-4 text-success shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
              ) : c.status === "warn" ? (
                <AlertTriangle
                  className="size-4 text-warning shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
              ) : (
                <XCircle
                  className="size-4 text-danger shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">{c.label}</p>
                {!compact || c.status !== "ok" ? (
                  <p className="text-xs text-muted mt-0.5">{c.detail}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
