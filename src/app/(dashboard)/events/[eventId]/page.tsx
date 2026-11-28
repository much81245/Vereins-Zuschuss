// src/app/(dashboard)/events/[eventId]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Split, FileSignature, Lock } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { formatDateDe, loadEventBundle, toIsoDate } from "@/lib/events/eventData";
import {
  AttendanceBoardClient,
  type EventPersonRow,
  type PoolPerson,
} from "@/components/events/AttendanceBoardClient";
import { ComplianceChecklist } from "@/components/events/ComplianceChecklist";
import { badgeClasses, buttonClasses, panelClasses } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function EventDetailContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const clubId = session!.user.clubId;
  const bundle = await loadEventBundle(eventId, clubId);
  if (!bundle) notFound();
  const { event: ev, compliance, subsidy, days, people, program } = bundle;

  const poolRaw = await db.orm.public.Participant
    .where({ clubId })
    .select("id", "firstName", "lastName", "dateOfBirth", "zip", "city", "email")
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
      hasEmail: Boolean(p.email),
      hasLicense: p.licenses.some(
        (l) => l.isActive && (!l.expiresAt || new Date(String(l.expiresAt)) >= now)
      ),
      consentMissing: age < 16 && p.consent?.status !== "GRANTED",
    };
  });

  const rows: EventPersonRow[] = people.map((p) => ({
    attendanceId: p.firstAttendanceId,
    participantId: p.participantId,
    firstName: p.firstName,
    lastName: p.lastName,
    email: p.email,
    participantType: p.role,
    firstDate: p.firstDate,
    daysCount: p.entries,
    totalSubsidyRate:
      ev.eventType === "OVERNIGHT_CAMP" &&
      p.role === "PARTICIPANT" &&
      p.age >= program.limits.minAge &&
      p.age < program.limits.maxAge
        ? Math.min(ev.overnightCount ?? 0, program.limits.maxOvernights) * program.rates.overnight
        : p.totalSubsidyRate,
    subsidyEligible:
      p.role === "PARTICIPANT" && p.age >= program.limits.minAge && p.age < program.limits.maxAge,
    consentMissing: p.role === "PARTICIPANT" && p.age < 16 && !p.consentGranted,
    signatureHashPreview: p.signatureHashPreview,
    signedAt: p.signedAt,
  }));

  const nParticipants = people.filter((p) => p.role === "PARTICIPANT").length;
  const nSupervisors = people.filter((p) => p.role === "SUPERVISOR").length;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors duration-150"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Zurück zu den Maßnahmen
        </Link>

        <div className={`${panelClasses} p-6 flex flex-wrap items-start justify-between gap-4`}>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={badgeClasses("accent")}>{program.shortName}</span>
              <span className="text-xs text-muted">
                {ev.eventType === "DAY_CAMP"
                  ? `Tagesmaßnahme (${ev.durationHours ?? 0} Std./Tag)`
                  : `Übernachtungsfreizeit (${ev.overnightCount ?? 0} Nächte)`}
                {days.length > 1 ? ` · ${days.length} Tage zusammengefasst` : ""}
              </span>
              {ev.isLocked && (
                <span className={badgeClasses("success")}>
                  <Lock className="size-3" strokeWidth={1.75} />
                  Eingereicht {ev.submittedAt ? formatDateDe(ev.submittedAt) : ""}
                </span>
              )}
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">{ev.title}</h1>
            <p className="text-sm text-muted">
              {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
              {ev.location ? ` · ${ev.location}` : ""}
              {ev.manager ? ` · Leitung: ${ev.manager.name}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/events/${ev.id}/split`} className={buttonClasses("secondary")}>
              <Split className="size-4" strokeWidth={1.75} />
              Stadt / Landkreis
            </Link>
            <Link href={`/events/${ev.id}/export`} className={buttonClasses("primary")}>
              <FileSignature className="size-4" strokeWidth={1.75} />
              {ev.isLocked ? "Antrag ansehen" : "Antrag erstellen & einreichen"}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={`${panelClasses} p-4`}>
          <p className="text-xs text-muted">Zuschuss (unterschrieben &amp; förderfähig)</p>
          <p
            className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg"
            data-testid="subsidy-secured"
          >
            {eur(subsidy.secured)}
          </p>
          <p className="mt-1 text-xs text-success tabular-nums">
            Möglich bei vollständigen Unterschriften:{" "}
            <span className="text-muted">{eur(subsidy.expected)}</span>
          </p>
        </div>

        <div className={`${panelClasses} p-4`}>
          <p className="text-xs text-muted">Personen</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
            {nParticipants}{" "}
            <span className="text-sm font-normal text-muted">Teilnehmende</span>
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {nSupervisors} Betreuende · Schlüssel 1:{program.limits.participantsPerSupervisor}
          </p>
        </div>

        <div className={`${panelClasses} p-4`}>
          <p className="text-xs text-muted">Einreichungsfrist</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
            {ev.submissionDeadline ? formatDateDe(ev.submissionDeadline) : "—"}
          </p>
          <p className="mt-1 text-xs text-muted">
            {program.limits.submissionWeeks} Wochen nach Maßnahmenende
          </p>
        </div>
      </div>

      <ComplianceChecklist result={compliance} compact />

      <AttendanceBoardClient
        eventId={ev.id}
        days={days}
        isLocked={ev.isLocked}
        rows={rows}
        pool={pool}
      />
    </div>
  );
}

export default function EventDetailPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<div className="h-72 rounded-lg bg-subtle animate-pulse" />}>
      <EventDetailContentFromParams params={params} />
    </Suspense>
  );
}

async function EventDetailContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventDetailContent eventId={eventId} />;
}
