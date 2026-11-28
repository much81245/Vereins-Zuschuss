// src/app/(dashboard)/events/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { Plus, CalendarDays, Clock, Euro, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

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
  const events = await db.orm.public.Event
    .where({ clubId: session!.user.clubId })
    .orderBy((e) => e.startDate.desc())
    .all();

  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <CalendarDays className="h-10 w-10 text-slate-300 mx-auto mb-3" />
        <p className="font-semibold text-slate-800">Noch keine Maßnahmen</p>
        <p className="text-sm text-slate-500 mt-1">
          Lege deine erste Tagesmaßnahme oder Freizeit an, um Unterschriften
          und Zuschüsse zu erfassen.
        </p>
        <Link
          href="/events/new"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Neue Maßnahme
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {events.map((ev) => {
        const daysLeft = getDaysRemaining(ev.submissionDeadline);
        return (
          <Link
            key={ev.id}
            href={`/events/${ev.id}`}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300 transition-colors flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-700">
                  {ev.fundingBody}
                </span>
                <span className="text-xs text-slate-500">
                  {ev.eventType === "DAY_CAMP"
                    ? "Tagesmaßnahme"
                    : "Übernachtungsfreizeit"}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mt-1">
                {ev.title}
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
                {ev.location ? ` · ${ev.location}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {daysLeft !== null && !ev.submittedAt && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    daysLeft <= 14
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {daysLeft >= 0
                    ? `Frist: ${daysLeft} Tage`
                    : "Frist abgelaufen"}
                </span>
              )}

              <div className="text-right">
                <p className="text-xs text-slate-500">Zuschuss (vorl.)</p>
                <p className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <Euro className="h-4 w-4 text-emerald-600" />
                  {Number(ev.calculatedTotal ?? 0).toFixed(2)} €
                </p>
              </div>

              <ArrowRight className="h-5 w-5 text-slate-400" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function EventsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Maßnahmen</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tagesmaßnahmen, Freizeiten und 6-Wochen-Fristen-Radar.
          </p>
        </div>
        <Link
          href="/events/new"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Neue Maßnahme
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
        }
      >
        <EventsListContent />
      </Suspense>
    </div>
  );
}
