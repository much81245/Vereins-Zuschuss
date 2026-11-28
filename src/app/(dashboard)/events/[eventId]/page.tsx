// src/app/(dashboard)/events/[eventId]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Euro, Split, FileSignature, Clock, Lock, Users } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { formatDateDe, loadEventBundle, toIsoDate } from "@/lib/events/eventData";
import {
  AttendanceBoardClient,
  type AttendanceRowItem,
  type PoolPerson,
} from "@/components/events/AttendanceBoardClient";
import { ComplianceChecklist } from "@/components/events/ComplianceChecklist";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function EventDetailContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const clubId = session!.user.clubId;
  const bundle = await loadEventBundle(eventId, clubId);
  if (!bundle) notFound();
  const { event: ev, attendances, compliance, subsidy, days, people, program } = bundle;

  const poolRaw = await db.orm.public.Participant
    .where({ clubId })
    .select("id", "firstName", "lastName", "dateOfBirth", "zip", "city")
    .include("licenses", (l) => l.select("type", "isActive", "expiresAt"))
    .include("consent", (c) => c.select("status"))
    .orderBy([(p) => p.lastName.asc(), (p) => p.firstName.asc()])
    .all();
  const start = new Date(`${bundle.startIso}T00:00:00Z`);
  const now = new Date();
  const pool: PoolPerson[] = poolRaw.map((p) => {
    const age = ageAt(new Date(`${toIsoDate(p.dateOfBirth)}T00:00:00Z`), start);
    return {
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      age,
      zip: p.zip,
      city: p.city,
      hasLicense: p.licenses.some(
        (l) => l.isActive && (!l.expiresAt || new Date(String(l.expiresAt)) >= now)
      ),
      consentMissing: age < 16 && p.consent?.status !== "GRANTED",
    };
  });

  const rows: AttendanceRowItem[] = attendances
    .filter((a) => a.participant !== null)
    .map((a) => ({
      id: a.id,
      participantId: a.participantId,
      firstName: a.participant!.firstName,
      lastName: a.participant!.lastName,
      participantType: a.participantType as "PARTICIPANT" | "SUPERVISOR",
      date: toIsoDate(a.date),
      isPresent: a.isPresent,
      subsidyRate: Number(a.subsidyRate).toFixed(2),
      subsidyEligible: a.subsidyEligible,
      signatureHashPreview: a.signature ? a.signature.signatureHash.substring(0, 8).toUpperCase() : null,
      signedAt: a.signature ? String(a.signature.signedAt) : null,
    }));

  const todayIso = now.toISOString().split("T")[0]!;
  const defaultDate = days.includes(todayIso) ? todayIso : days[0]!;
  const nParticipants = people.filter((p) => p.role === "PARTICIPANT").length;
  const nSupervisors = people.filter((p) => p.role === "SUPERVISOR").length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zu den Maßnahmen
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                {program.shortName}
              </span>
              <span className="text-xs text-slate-500">
                {ev.eventType === "DAY_CAMP"
                  ? `Tagesmaßnahme (${ev.durationHours ?? 0} Std./Tag)`
                  : `Übernachtungsfreizeit (${ev.overnightCount ?? 0} Nächte)`}
              </span>
              {ev.isLocked && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
                  <Lock className="h-3 w-3" /> Eingereicht {ev.submittedAt ? formatDateDe(ev.submittedAt) : ""}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{ev.title}</h1>
            <p className="text-sm text-slate-500 mt-1">
              {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
              {ev.location ? ` · ${ev.location}` : ""}
              {ev.manager ? ` · Leitung: ${ev.manager.name}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/events/${ev.id}/split`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Split className="h-4 w-4 text-blue-600" />
              Stadt / Landkreis
            </Link>
            <Link
              href={`/events/${ev.id}/export`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <FileSignature className="h-4 w-4" />
              {ev.isLocked ? "Antrag ansehen" : "Antrag erstellen & einreichen"}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Zuschuss (unterschrieben & förderfähig)</span>
            <Euro className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900" data-testid="subsidy-secured">
            {eur(subsidy.secured)}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Möglich bei vollständigen Unterschriften: {eur(subsidy.expected)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Personen</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {nParticipants} <span className="text-sm font-medium text-slate-500">Teilnehmende</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {nSupervisors} Betreuende · Schlüssel 1:{program.limits.participantsPerSupervisor}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Einreichungsfrist</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900">
            {ev.submissionDeadline ? formatDateDe(ev.submissionDeadline) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {program.limits.submissionWeeks} Wochen nach Maßnahmenende
          </p>
        </div>
      </div>

      <ComplianceChecklist result={compliance} compact layout="grid" />

      <AttendanceBoardClient
        eventId={ev.id}
        days={days}
        defaultDate={defaultDate}
        isLocked={ev.isLocked}
        rows={rows}
        pool={pool}
      />
    </div>
  );
}

export default function EventDetailPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<div className="h-72 rounded-2xl bg-slate-200 animate-pulse" />}>
      <EventDetailContentFromParams params={params} />
    </Suspense>
  );
}

async function EventDetailContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventDetailContent eventId={eventId} />;
}
