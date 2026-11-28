// src/app/(dashboard)/dashboard/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import {
  Plus,
  ArrowRight,
  UploadCloud,
  Lock,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import {
  formatDateDe,
  loadEventsMetrics,
  sortEventsByPriority,
  toIsoDate,
} from "@/lib/events/eventData";
import { ClickableTableRow } from "@/components/ui/ClickableTableRow";
import { badgeClasses, buttonClasses, panelClasses } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function DashboardContent() {
  const session = await auth();
  const { clubId, role, id: userId } = session!.user;
  const isTrainer = role === "TRAINER";

  const eventsQuery = isTrainer
    ? db.orm.public.Event.where({ clubId, managerId: userId })
    : db.orm.public.Event.where({ clubId });

  const [events, participantsAgg] = await Promise.all([
    eventsQuery
      .orderBy((e) => e.startDate.desc())
      .all(),
    db.orm.public.Participant.where({ clubId }).aggregate((a) => ({ total: a.count() })),
  ]);

  const metricsMap = await loadEventsMetrics(events);
  const shownEvents = sortEventsByPriority(events, metricsMap).slice(0, 8);

  const todayIso = new Date().toISOString().split("T")[0]!;
  const open = events.filter((e) => !e.submittedAt);
  const submitted = events.filter((e) => e.submittedAt);
  const securedOpenSum = open.reduce(
    (s, e) => s + (metricsMap.get(e.id)?.secured ?? 0),
    0
  );
  const expectedOpenSum = open.reduce(
    (s, e) => s + (metricsMap.get(e.id)?.expected ?? 0),
    0
  );
  const submittedSum = submitted.reduce((s, e) => s + Number(e.calculatedTotal ?? 0), 0);
  const dueSoon = open.filter(
    (e) => e.submissionDeadline && toIsoDate(e.endDate) <= todayIso
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Hallo {session?.user?.name?.split(" ")[0]}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/participants/import" className={buttonClasses("secondary")}>
            <UploadCloud className="size-4" strokeWidth={1.75} />
            Liste importieren
          </Link>
          <Link href="/events/new" className={buttonClasses("primary")}>
            <Plus className="size-4" strokeWidth={1.75} />
            Neue Maßnahme
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Gesicherte Zuschüsse (offen)"
          value={eur(securedOpenSum)}
          meta={
            expectedOpenSum > securedOpenSum
              ? `max. ${eur(expectedOpenSum)} möglich (${open.length} offen)`
              : `${open.length} offene Maßnahme(n)`
          }
          testId="kpi-expected"
        />
        <Kpi
          label="Bereits beantragt"
          value={eur(submittedSum)}
          meta={`${submitted.length} eingereicht`}
        />
        <Kpi
          label="Mitglieder (Stammdaten)"
          value={String(participantsAgg.total)}
          meta="Erfasste Personen"
        />
        <Kpi
          label="Antrag einreichen (Frist läuft)"
          value={String(dueSoon.length)}
          meta={
            dueSoon.length > 0
              ? "Durchgeführt, aber noch nicht eingereicht"
              : "Keine offenen Abgaben nach Ende"
          }
          metaTone={dueSoon.length > 0 ? "warning" : "muted"}
        />
      </div>

      {events.length === 0 && (
        <section className={`${panelClasses} p-6 space-y-4`}>
          <h2 className="text-sm font-semibold text-fg">Erste Schritte</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            {[
              ["1. Mitglieder importieren", "Excel, CSV, PDF oder Foto übernehmen"],
              ["2. Maßnahme anlegen", "Förderprogramm wählen – Regeln werden automatisch geprüft"],
              ["3. Unterschriften sammeln", "Link per E-Mail senden oder auf Gerät unterschreiben"],
              ["4. Antrag einreichen", "PDF wird befüllt, unterschrieben und versendet"],
            ].map(([title, desc]) => (
              <li key={title} className="rounded-md border border-border bg-subtle p-4">
                <p className="font-semibold text-fg">{title}</p>
                <p className="text-xs text-muted mt-1">{desc}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className={`${panelClasses} overflow-hidden`}>
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">
            {isTrainer ? "Meine Maßnahmen" : "Maßnahmen"}
          </h2>
          <Link
            href="/events"
            className="text-xs font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1 transition-colors duration-150"
          >
            Alle ansehen
            <ArrowRight className="size-3.5" strokeWidth={1.75} />
          </Link>
        </div>
        {events.length === 0 ? (
          <div className="p-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted">Noch keine Maßnahmen angelegt.</p>
            <Link href="/events/new" className={buttonClasses("secondary")}>
              <Plus className="size-4" strokeWidth={1.75} />
              Erste Maßnahme anlegen
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border h-9 text-xs font-medium text-muted text-left">
                  <th className="px-4 font-medium">Maßnahme</th>
                  <th className="px-4 font-medium">Träger</th>
                  <th className="px-4 font-medium">Zeitraum</th>
                  <th
                    className="px-4 font-medium text-right"
                    title="Teilnehmende / Betreuende"
                  >
                    Teiln. / Betr.
                  </th>
                  <th className="px-4 font-medium text-right">Unterschriften</th>
                  <th className="px-4 font-medium">Status / Frist</th>
                  <th className="px-4 font-medium text-right">Zuschuss (gesichert)</th>
                </tr>
              </thead>
              <tbody>
                {shownEvents.map((ev) => {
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
                      <td className="px-4 font-medium text-fg">
                        <Link
                          href={`/events/${ev.id}`}
                          className="hover:text-accent transition-colors duration-150"
                        >
                          {ev.title}
                        </Link>
                      </td>
                      <td className="px-4">
                        <span className={badgeClasses("neutral")}>{ev.fundingBody}</span>
                      </td>
                      <td className="px-4 text-muted tabular-nums whitespace-nowrap">
                        {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
                      </td>
                      <td
                        className="px-4 text-right tabular-nums text-muted whitespace-nowrap"
                        title={`${ev.participantCount ?? 0} Teilnehmende, ${ev.supervisorCount ?? 0} Betreuende`}
                      >
                        {ev.participantCount ?? 0} / {ev.supervisorCount ?? 0}
                      </td>
                      <td className="px-4 text-right tabular-nums whitespace-nowrap">
                        {m.totalPeople > 0 ? (
                          <span className={allSigned ? "text-success font-medium" : "text-muted"}>
                            {m.signedPeople} / {m.totalPeople}
                          </span>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                      <td className="px-4 whitespace-nowrap">
                        {ev.submittedAt ? (
                          <span className={badgeClasses("success")}>
                            <Lock className="size-3" strokeWidth={1.75} />
                            eingereicht
                          </span>
                        ) : ev.submissionDeadline ? (
                          <span className="text-xs text-muted tabular-nums">
                            Frist {formatDateDe(ev.submissionDeadline)}
                          </span>
                        ) : (
                          <span className="text-xs text-faint">—</span>
                        )}
                      </td>
                      <td className="px-4 text-right tabular-nums whitespace-nowrap">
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
        )}
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  meta,
  metaTone = "muted",
  testId,
}: {
  label: string;
  value: string;
  meta?: string;
  metaTone?: "muted" | "warning" | "success";
  testId?: string;
}) {
  const metaCls =
    metaTone === "warning"
      ? "text-warning"
      : metaTone === "success"
      ? "text-success"
      : "text-muted";
  return (
    <div className={`${panelClasses} p-4`}>
      <p className="text-xs text-muted">{label}</p>
      <p
        className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg"
        data-testid={testId}
      >
        {value}
      </p>
      {meta && <p className={`mt-1 text-xs ${metaCls}`}>{meta}</p>}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-64 bg-subtle rounded-md animate-pulse" />
          <div className="grid gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-subtle rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
