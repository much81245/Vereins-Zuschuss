// src/app/(dashboard)/guide/page.tsx
import { Suspense } from "react";
import {
  BookOpen,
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

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

const STATUS_STYLE: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  unchanged: "bg-green-50 text-green-700 border-green-200",
  changed: "bg-amber-50 text-amber-800 border-amber-300",
  error: "bg-red-50 text-red-700 border-red-200",
  blocked: "bg-slate-100 text-slate-600 border-slate-200",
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
  const all = Object.values(FUNDING_PROGRAMS).flatMap((p) => p.sources.map((s) => ({ ...s, program: p.shortName })));

  return (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {all.map((s) => {
        const rec = byUrl.get(s.url);
        let facts: { amounts: string[]; snippets: string[] } | null = null;
        try {
          facts = rec?.extractedFacts ? JSON.parse(rec.extractedFacts) : null;
        } catch {
          facts = null;
        }
        return (
          <li key={s.url} className="p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {s.program}: {s.title}
                </p>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1">
                  {s.url} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="text-right">
                <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[rec?.lastStatus ?? ""] ?? "bg-slate-50 text-slate-500 border-slate-200"}`}>
                  {rec?.lastStatus ? STATUS_LABEL[rec.lastStatus] : "noch nicht geprüft"}
                </span>
                {rec?.lastCheckedAt && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    geprüft {new Date(String(rec.lastCheckedAt)).toLocaleString("de-DE")}
                  </p>
                )}
              </div>
            </div>
            {facts && (facts.amounts.length > 0 || facts.snippets.length > 0) && (
              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer text-slate-700">
                  Gefundene Angaben ({facts.amounts.length} Beträge, {facts.snippets.length} Textstellen)
                </summary>
                {facts.amounts.length > 0 && <p className="mt-2">Beträge: {facts.amounts.join(" · ")}</p>}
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
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center gap-2 text-blue-600 text-sm font-semibold mb-1">
          <BookOpen className="h-4 w-4" />
          <span>Wissensdatenbank · Bayern</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Förderrichtlinien & rechtliche Anforderungen</h1>
        <p className="text-sm text-slate-500 mt-1">
          Diese Regeln prüft die App automatisch bei jeder Maßnahme (Antrags-Check). Der
          Richtlinien-Monitor überwacht die Quellen der Förderträger auf Änderungen.
        </p>
      </div>

      {programs.map((p) => (
        <section key={p.key} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">{p.name}</h2>
              <p className="text-xs text-slate-500">
                {p.provider} · Fördergebiet: {p.region}
                {p.submissionEmail ? ` · Einreichung: ${p.submissionEmail}` : ""}
              </p>
            </div>
            <span className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              {p.shortName}
            </span>
          </div>
          <div className="p-6 grid gap-4 sm:grid-cols-3">
            <Fact icon={<Euro className="h-5 w-5 text-emerald-600" />} title="Fördersätze">
              <strong>{eur(p.rates.dayCamp)}</strong> pro Tag & Person (ab {p.limits.minDurationHours} Std.)
              <br />
              <strong>{eur(p.rates.overnight)}</strong> pro Übernachtung (max. {p.limits.maxOvernights})
            </Fact>
            <Fact icon={<Users className="h-5 w-5 text-blue-600" />} title="Teilnehmende & Schlüssel">
              Alter <strong>{p.limits.minAge}–{p.limits.maxAge - 1} J.</strong>, mind.{" "}
              <strong>{p.limits.minParticipants}</strong> TN. Betreuung <strong>1:{p.limits.participantsPerSupervisor}</strong> mit
              JULEICA/ÜL-Lizenz.
            </Fact>
            <Fact icon={<Clock className="h-5 w-5 text-amber-600" />} title="Frist">
              Einreichung spätestens <strong>{p.limits.submissionWeeks} Wochen</strong> nach Ende der Maßnahme.
            </Fact>
          </div>
          <div className="px-6 pb-6 grid gap-4 md:grid-cols-3">
            <ListBox tone="green" title="Förderfähig" icon={<CheckCircle2 className="h-4 w-4 text-green-600" />} items={p.eligibleActivities} />
            <ListBox tone="red" title="Nicht förderfähig" icon={<XCircle className="h-4 w-4 text-red-600" />} items={p.excludedActivities} />
            <ListBox tone="slate" title="Unterlagen" icon={<FileText className="h-4 w-4 text-slate-600" />} items={p.requiredDocuments} />
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <Scale className="h-5 w-5 text-blue-600" />
          Rechtliche Anforderungen (DSGVO & Zuwendungsrecht)
        </h2>
        <ul className="text-sm text-slate-700 list-disc pl-5 space-y-1.5">
          {programs[0]!.legalNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <Radar className="h-5 w-5 text-blue-600" />
              Richtlinien-Monitor (Crawler)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Ruft die Seiten der Förderträger ab (robots.txt wird beachtet), extrahiert Beträge &
              Fördertexte und meldet Änderungen. Hinterlegte Regeln immer mit der aktuellen
              Richtlinie abgleichen.
            </p>
          </div>
          <GuidelineMonitorButton />
        </div>
        <Suspense fallback={<div className="h-32 rounded-xl bg-slate-100 animate-pulse" />}>
          <MonitorStatus />
        </Suspense>
      </section>
    </div>
  );
}

function Fact({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      {icon}
      <h3 className="mt-2 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-600 mt-1">{children}</p>
    </div>
  );
}

function ListBox({ tone, title, icon, items }: { tone: "green" | "red" | "slate"; title: string; icon: React.ReactNode; items: string[] }) {
  const cls = { green: "border-green-200 bg-green-50/50", red: "border-red-200 bg-red-50/50", slate: "border-slate-200 bg-slate-50" }[tone];
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">{icon}{title}</h3>
      <ul className="mt-2 text-xs text-slate-700 list-disc pl-4 space-y-1">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
