// src/app/(dashboard)/events/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { Plus, Clock, Lock } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { loadEventsMetrics, sortEventsByPriority } from "@/lib/events/eventData";
import { ClickableTableRow } from "@/components/ui/ClickableTableRow";
import { badgeClasses, buttonClasses, panelClasses } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

function formatDateDe(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  const iso = s.split("T")[0] ?? s;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

function getDaysRemaining(deadline: unknown): number | null {
  if (!deadline) return null;
  const d = deadline instanceof Date ? deadline : new Date(String(deadline));
  const diffMs = d.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

async function EventsListContent() {
  const session = await auth();
  const isTrainer = session!.user.role === "TRAINER";
  const eventsQuery = isTrainer
    ? db.orm.public.Event.where({ clubId: session!.user.clubId, managerId: session!.user.id })
    : db.orm.public.Event.where({ clubId: session!.user.clubId });
  const events = await eventsQuery
    .orderBy((e) => e.startDate.desc())
    .all();
  const metricsMap = await loadEventsMetrics(events);
  const sortedEvents = sortEventsByPriority(events, metricsMap);

  if (events.length === 0) {
    return (
      <div className={`${panelClasses} p-6 flex flex-wrap items-center justify-between gap-4`}>
        <div>
          <p className="text-sm font-semibold text-fg">Noch keine Maßnahmen</p>
          <p className="text-sm text-muted mt-1">
            Lege deine erste Tagesmaßnahme oder Freizeit an, um Unterschriften und Zuschüsse zu erfassen.
          </p>
        </div>
        <Link href="/events/new" className={buttonClasses("secondary")}>
          <Plus className="size-4" strokeWidth={1.75} />
          Neue Maßnahme
        </Link>
      </div>
    );
  }

  return (
    <div className={`${panelClasses} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border h-9 text-xs font-medium text-muted text-left">
              <th className="px-4 font-medium">Maßnahme</th>
              <th className="px-4 font-medium">Träger &amp; Art</th>
              <th className="px-4 font-medium">Zeitraum</th>
              <th className="px-4 font-medium">Frist / Status</th>
              <th className="px-4 font-medium text-right">Unterschriften</th>
              <th className="px-4 font-medium text-right">Zuschuss (gesichert)</th>
            </tr>
          </thead>
          <tbody>
            {sortedEvents.map((ev) => {
              const daysLeft = getDaysRemaining(ev.submissionDeadline);
              const m = metricsMap.get(ev.id) ?? {
                signedPeople: 0,
                totalPeople: 0,
                secured: 0,
                expected: 0,
                eventEligible: false,
                readyToSubmit: false,
                issueHint: null,
              };
              const allSigned = m.totalPeople > 0 && m.signedPeople === m.totalPeople;
              return (
                <ClickableTableRow
                  key={ev.id}
                  href={`/events/${ev.id}`}
                  className="h-10 border-b border-border last:border-b-0 hover:bg-subtle transition-colors duration-150"
                >
                  <td className="px-4 py-2">
                    <Link
                      href={`/events/${ev.id}`}
                      className="font-medium text-fg hover:text-accent transition-colors duration-150"
                    >
                      {ev.title}
                    </Link>
                    {ev.location && (
                      <p className="text-xs text-muted">{ev.location}</p>
                    )}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className={badgeClasses("accent")}>{ev.fundingBody}</span>
                      <span className="text-xs text-muted">
                        {ev.eventType === "DAY_CAMP" ? "Tagesmaßnahme" : "Übernachtungsfreizeit"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-muted tabular-nums whitespace-nowrap">
                    {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {ev.submittedAt ? (
                      <span className={badgeClasses("success")}>
                        <Lock className="size-3" strokeWidth={1.75} />
                        eingereicht
                      </span>
                    ) : daysLeft !== null ? (
                      <span
                        className={badgeClasses(daysLeft <= 14 ? "danger" : "warning")}
                      >
                        <Clock className="size-3" strokeWidth={1.75} />
                        {daysLeft >= 0 ? `Frist: ${daysLeft} Tage` : "Frist abgelaufen"}
                      </span>
                    ) : (
                      <span className="text-xs text-faint">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                    {m.totalPeople > 0 ? (
                      <span className={allSigned ? "text-success font-medium" : "text-muted"}>
                        {m.signedPeople} / {m.totalPeople}
                      </span>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                    <span className="font-medium text-fg">
                      {eur(ev.submittedAt ? Number(ev.calculatedTotal ?? m.secured) : m.secured)}
                    </span>
                    {!ev.submittedAt && !m.eventEligible && m.issueHint ? (
                      <span className="block text-xs text-warning">
                        {m.issueHint}
                      </span>
                    ) : !ev.submittedAt && m.expected > m.secured ? (
                      <span className="block text-xs text-muted">
                        max. {eur(m.expected)}
                      </span>
                    ) : !ev.submittedAt && m.issueHint ? (
                      <span className="block text-xs text-warning">
                        {m.issueHint}
                      </span>
                    ) : null}
                  </td>
                </ClickableTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function EventsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-fg">Maßnahmen</h1>
        <Link href="/events/new" className={buttonClasses("primary")}>
          <Plus className="size-4" strokeWidth={1.75} />
          Neue Maßnahme
        </Link>
      </div>

      <Suspense fallback={<div className="h-48 rounded-lg bg-subtle animate-pulse" />}>
        <EventsListContent />
      </Suspense>
    </div>
  );
}
