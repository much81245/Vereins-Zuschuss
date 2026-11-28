// src/app/(dashboard)/dashboard/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import {
  Plus,
  Users,
  CalendarDays,
  Clock,
  ArrowRight,
  Euro,
  UploadCloud,
  PenLine,
  Send,
  Lock,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { formatDateDe, toIsoDate } from "@/lib/events/eventData";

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
      .include("dailyLists", (d) => d.count())
      .orderBy((e) => e.startDate.desc())
      .all(),
    db.orm.public.Participant.where({ clubId }).aggregate((a) => ({ total: a.count() })),
  ]);

  const todayIso = new Date().toISOString().split("T")[0]!;
  const open = events.filter((e) => !e.submittedAt);
  const submitted = events.filter((e) => e.submittedAt);
  const expected = open.reduce((s, e) => s + Number(e.calculatedTotal ?? 0), 0);
  const submittedSum = submitted.reduce((s, e) => s + Number(e.calculatedTotal ?? 0), 0);
  const dueSoon = open.filter(
    (e) => e.submissionDeadline && toIsoDate(e.endDate) <= todayIso
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hallo {session?.user?.name?.split(" ")[0]} 👋</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {session?.user?.clubName} · {isTrainer ? "Deine Maßnahmen als Übungsleiter/in" : "Alle Maßnahmen des Vereins"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/participants/import"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <UploadCloud className="h-4 w-4" />
            Liste importieren
          </Link>
          <Link
            href="/events/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Neue Maßnahme
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Voraussichtliche Zuschüsse (offen)" value={eur(expected)} icon={<Euro className="h-4 w-4 text-emerald-600" />} testId="kpi-expected" />
        <Kpi label="Bereits beantragt" value={eur(submittedSum)} icon={<Send className="h-4 w-4 text-blue-600" />} />
        <Kpi label="Teilnehmende (Stammdaten)" value={String(participantsAgg.total)} icon={<Users className="h-4 w-4 text-blue-600" />} />
        <Kpi label="Jetzt einreichen (Frist läuft)" value={String(dueSoon.length)} icon={<Clock className="h-4 w-4 text-amber-600" />} />
      </div>

      {events.length === 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-6">
          <h2 className="font-semibold text-slate-900">So funktioniert&apos;s</h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-4 text-sm">
            {[
              [UploadCloud, "1. Teilnehmende importieren", "Excel, CSV, PDF oder Foto per Drag & Drop"],
              [CalendarDays, "2. Maßnahme anlegen", "Förderprogramm wählen – Regeln werden automatisch geprüft"],
              [PenLine, "3. Unterschriften sammeln", "Tablet herumreichen – Unterschriften-Runde"],
              [Send, "4. Antrag einreichen", "PDF wird befüllt, unterschrieben und versendet"],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof UploadCloud;
              return (
                <li key={t as string} className="rounded-xl bg-white border border-blue-100 p-4">
                  <I className="h-5 w-5 text-blue-600" />
                  <p className="mt-2 font-semibold text-slate-900">{t as string}</p>
                  <p className="text-xs text-slate-500 mt-1">{d as string}</p>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{isTrainer ? "Meine Maßnahmen" : "Maßnahmen"}</h2>
          <Link href="/events" className="text-sm font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1">
            Alle ansehen <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {events.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">Noch keine Maßnahmen angelegt.</div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {events.slice(0, 8).map((ev) => (
              <li key={ev.id}>
                <Link href={`/events/${ev.id}`} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50 transition-colors">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{ev.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ev.fundingBody} · {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)} ·{" "}
                      {ev.participantCount ?? 0} TN / {ev.supervisorCount ?? 0} Betreuende · {ev.dailyLists} Einträge
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {ev.submittedAt ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
                        <Lock className="h-3 w-3" /> eingereicht
                      </span>
                    ) : ev.submissionDeadline ? (
                      <span className="text-xs text-slate-500">Frist {formatDateDe(ev.submissionDeadline)}</span>
                    ) : null}
                    <span className="font-semibold text-slate-900">{eur(Number(ev.calculatedTotal ?? 0))}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Kpi({ label, value, icon, testId }: { label: string; value: string; icon: React.ReactNode; testId?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
        <span>{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900" data-testid={testId}>{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-8 w-64 bg-slate-200 rounded-lg" />
          <div className="grid gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-slate-200 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
