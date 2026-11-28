// src/app/(dashboard)/dashboard/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { Plus, Users, CalendarDays, Clock, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

async function DashboardContent() {
  const session = await auth();
  const clubId = session!.user.clubId;

  const [events, participantsAgg] = await Promise.all([
    db.orm.public.Event
      .where({ clubId })
      .orderBy((e) => e.startDate.desc())
      .limit(10)
      .all(),
    db.orm.public.Participant
      .where({ clubId })
      .aggregate((a) => ({ total: a.count() })),
  ]);

  const openDeadlines = events.filter(
    (e) => e.submissionDeadline && !e.submittedAt
  );

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Willkommen, {session?.user?.name}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {session?.user?.clubName} — Übersicht deiner Maßnahmen & Fristen
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/participants"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Users className="h-4 w-4" />
            Teilnehmende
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

      {/* KPI Karten */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Erfasste Maßnahmen</span>
            <CalendarDays className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{events.length}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Stammdaten (Teilnehmende)</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {participantsAgg.total}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Offene Fristen (6 Wochen)</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {openDeadlines.length}
          </p>
        </div>
      </div>

      {/* Letzte Maßnahmen */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Aktuelle Maßnahmen</h2>
          <Link
            href="/events"
            className="text-sm font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Alle ansehen
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-600 text-sm">
              Noch keine Maßnahmen angelegt.
            </p>
            <Link
              href="/events/new"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              <Plus className="h-4 w-4" />
              Erste Maßnahme erstellen
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {events.map((ev) => (
              <li key={ev.id}>
                <Link
                  href={`/events/${ev.id}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <p className="font-medium text-slate-900">{ev.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ev.fundingBody} ·{" "}
                      {ev.eventType === "DAY_CAMP"
                        ? "Tagesmaßnahme"
                        : "Übernachtungsfreizeit"}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-8 w-64 bg-slate-200 rounded-lg" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="h-28 bg-slate-200 rounded-2xl" />
            <div className="h-28 bg-slate-200 rounded-2xl" />
            <div className="h-28 bg-slate-200 rounded-2xl" />
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
