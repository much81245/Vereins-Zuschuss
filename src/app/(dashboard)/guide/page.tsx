// src/app/(dashboard)/guide/page.tsx
import { Suspense } from "react";
import {
  CheckCircle2,
  XCircle,
  Euro,
  Clock,
  Users,
  Radar,
  Scale,
  ExternalLink,
  FileText,
} from "lucide-react";
import { connection } from "next/server";
import { db } from "@/lib/prisma";
import { FUNDING_PROGRAMS } from "@/lib/subsidy/programs";
import { GuidelineMonitorButton } from "@/components/guide/GuidelineMonitorButton";
import { badgeClasses, panelClasses, type BadgeTone } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

const STATUS_TONE: Record<string, BadgeTone> = {
  new: "info",
  unchanged: "success",
  changed: "warning",
  error: "danger",
  blocked: "neutral",
};

const STATUS_LABEL: Record<string, string> = {
  new: "erstmals erfasst",
  unchanged: "unverändert",
  changed: "GEÄNDERT – prüfen",
  error: "nicht erreichbar",
  blocked: "robots.txt",
};

async function MonitorStatus() {
  await connection();
  const sources = await db.orm.public.GuidelineSource.orderBy((s) => s.programKey.asc()).all();
  const byUrl = new Map(sources.map((s) => [s.url, s]));
  const all = Object.values(FUNDING_PROGRAMS).flatMap((p) =>
    p.sources.map((s) => ({ ...s, program: p.shortName }))
  );

  return (
    <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
      {all.map((s) => {
        const rec = byUrl.get(s.url);
        let facts: { amounts: string[]; snippets: string[] } | null = null;
        try {
          facts = rec?.extractedFacts ? JSON.parse(rec.extractedFacts) : null;
        } catch {
          facts = null;
        }
        const tone = STATUS_TONE[rec?.lastStatus ?? ""] ?? "neutral";
        return (
          <li key={s.url} className="p-4 space-y-2 bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">
                  {s.program}: {s.title}
                </p>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-accent hover:underline inline-flex items-center gap-1 break-all"
                >
                  {s.url} <ExternalLink className="size-3 shrink-0" strokeWidth={1.75} />
                </a>
              </div>
              <div className="text-right shrink-0">
                <span className={badgeClasses(tone)}>
                  {rec?.lastStatus ? STATUS_LABEL[rec.lastStatus] : "noch nicht geprüft"}
                </span>
                {rec?.lastCheckedAt && (
                  <p className="text-xs text-muted mt-1 tabular-nums">
                    geprüft {new Date(String(rec.lastCheckedAt)).toLocaleString("de-DE")}
                  </p>
                )}
              </div>
            </div>
            {facts && (facts.amounts.length > 0 || facts.snippets.length > 0) && (
              <details className="text-xs text-muted">
                <summary className="cursor-pointer text-fg font-medium">
                  Gefundene Angaben ({facts.amounts.length} Beträge, {facts.snippets.length} Textstellen)
                </summary>
                {facts.amounts.length > 0 && (
                  <p className="mt-2 tabular-nums">Beträge: {facts.amounts.join(" · ")}</p>
                )}
                <ul className="mt-2 list-disc pl-5 space-y-1">
                  {facts.snippets.slice(0, 6).map((sn, i) => (
                    <li key={i}>{sn}</li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function GuidePage() {
  const programs = Object.values(FUNDING_PROGRAMS);
  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Förderrichtlinien (Bayern)
        </h1>
      </div>

      {programs.map((p) => (
        <section key={p.key} className={`${panelClasses} overflow-hidden`}>
          <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{p.name}</h2>
              <p className="text-xs text-muted mt-0.5">
                {p.provider} · Fördergebiet: {p.region}
                {p.submissionEmail ? ` · Einreichung: ${p.submissionEmail}` : ""}
              </p>
            </div>
            <span className={badgeClasses("accent")}>{p.shortName}</span>
          </div>
          <div className="p-6 grid gap-4 sm:grid-cols-3">
            <Fact icon={<Euro className="size-4 text-muted" strokeWidth={1.75} />} title="Fördersätze">
              <strong className="tabular-nums">{eur(p.rates.dayCamp)}</strong> pro Tag &amp; Person (ab{" "}
              {p.limits.minDurationHours} Std.)
              <br />
              <strong className="tabular-nums">{eur(p.rates.overnight)}</strong> pro Übernachtung (max.{" "}
              {p.limits.maxOvernights})
            </Fact>
            <Fact
              icon={<Users className="size-4 text-muted" strokeWidth={1.75} />}
              title="Teilnehmende & Schlüssel"
            >
              Alter{" "}
              <strong className="tabular-nums">
                {p.limits.minAge}–{p.limits.maxAge - 1} J.
              </strong>
              , mind. <strong className="tabular-nums">{p.limits.minParticipants}</strong>{" "}
              Teilnehmende. Betreuung{" "}
              <strong className="tabular-nums">1:{p.limits.participantsPerSupervisor}</strong> mit
              JULEICA/ÜL-Lizenz.
            </Fact>
            <Fact icon={<Clock className="size-4 text-muted" strokeWidth={1.75} />} title="Frist">
              Einreichung spätestens{" "}
              <strong className="tabular-nums">{p.limits.submissionWeeks} Wochen</strong> nach Ende
              der Maßnahme.
            </Fact>
          </div>
          <div className="px-6 pb-6 grid gap-4 md:grid-cols-3">
            <ListBox
              tone="green"
              title="Förderfähig"
              icon={<CheckCircle2 className="size-4 text-success" strokeWidth={1.75} />}
              items={p.eligibleActivities}
            />
            <ListBox
              tone="red"
              title="Nicht förderfähig"
              icon={<XCircle className="size-4 text-danger" strokeWidth={1.75} />}
              items={p.excludedActivities}
            />
            <ListBox
              tone="neutral"
              title="Unterlagen"
              icon={<FileText className="size-4 text-muted" strokeWidth={1.75} />}
              items={p.requiredDocuments}
            />
          </div>
        </section>
      ))}

      <section className={`${panelClasses} p-6 space-y-3`}>
        <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
          <Scale className="size-4 text-muted" strokeWidth={1.75} />
          Rechtliche Anforderungen (DSGVO &amp; Zuwendungsrecht)
        </h2>
        <ul className="text-sm text-muted list-disc pl-5 space-y-1.5">
          {programs[0]!.legalNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      <section className={`${panelClasses} p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
              <Radar className="size-4 text-muted" strokeWidth={1.75} />
              Richtlinien-Monitor (Crawler)
            </h2>
            <p className="text-xs text-muted mt-1">
              Ruft die Seiten der Förderträger ab (robots.txt wird beachtet), extrahiert Beträge &amp;
              Fördertexte und meldet Änderungen. Hinterlegte Regeln immer mit der aktuellen
              Richtlinie abgleichen.
            </p>
          </div>
          <GuidelineMonitorButton />
        </div>
        <Suspense fallback={<div className="h-32 rounded-lg bg-subtle animate-pulse" />}>
          <MonitorStatus />
        </Suspense>
      </section>
    </div>
  );
}

function Fact({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-bg p-4">
      {icon}
      <h3 className="mt-2 text-sm font-semibold text-fg">{title}</h3>
      <p className="text-sm text-muted mt-1">{children}</p>
    </div>
  );
}

function ListBox({
  tone,
  title,
  icon,
  items,
}: {
  tone: "green" | "red" | "neutral";
  title: string;
  icon: React.ReactNode;
  items: string[];
}) {
  const cls = {
    green: "border-success/25 bg-success/5",
    red: "border-danger/25 bg-danger/5",
    neutral: "border-border bg-subtle",
  }[tone];
  return (
    <div className={`rounded-md border p-4 ${cls}`}>
      <h3 className="text-sm font-semibold text-fg flex items-center gap-1.5">
        {icon}
        {title}
      </h3>
      <ul className="mt-2 text-xs text-muted list-disc pl-4 space-y-1">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
