// src/app/(dashboard)/events/[eventId]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Split, FileSignature, Lock } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { formatDateDe, loadEventBundle, toIsoDate } from "@/lib/events/eventData";
import { detectMunicipalityType } from "@/lib/subsidy/municipalityDetector";
import {
  AttendanceBoardClient,
  type EventPersonRow,
  type PoolPerson,
} from "@/components/events/AttendanceBoardClient";
import { ComplianceChecklist } from "@/components/events/ComplianceChecklist";
import { InfoTip } from "@/components/ui/InfoTip";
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
    subsidyEligible: p.role === "PARTICIPANT" && p.ageEligible && p.residenceOk,
    ageEligible: p.ageEligible,
    residenceOk: p.residenceOk,
    municipality: detectMunicipalityType(p.zip),
    hasAcceptedLicense: p.hasAcceptedLicense,
    consentMissing: p.role === "PARTICIPANT" && p.age < 16 && !p.consentGranted,
    signatureHashPreview: p.signatureHashPreview,
    signedAt: p.signedAt,
  }));

  const outOfRegionCount = people.filter((p) => p.role === "PARTICIPANT" && !p.residenceOk).length;
  const kjrOutCount = people.filter(
    (p) => p.role === "PARTICIPANT" && !p.residenceOk && detectMunicipalityType(p.zip) === "LANDKREIS"
  ).length;

  const nParticipants = people.filter((p) => p.role === "PARTICIPANT").length;
  const nSupervisors = people.filter((p) => p.role === "SUPERVISOR").length;
  const nLicensedSupervisors = people.filter(
    (p) => p.role === "SUPERVISOR" && p.hasAcceptedLicense
  ).length;
  const requiredSupervisors =
    nParticipants > 0
      ? Math.max(1, Math.ceil(nParticipants / program.limits.participantsPerSupervisor))
      : 0;
  const missingSupervisors = Math.max(0, requiredSupervisors - nLicensedSupervisors);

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
              {ev.isLocked && (
                <span className={badgeClasses("success")}>
                  <Lock className="size-3" strokeWidth={1.75} />
                  Eingereicht {ev.submittedAt ? formatDateDe(ev.submittedAt) : ""}
                </span>
              )}
              <InfoTip
                label="Maßnahmen-Details anzeigen"
                title={ev.title}
                triggerText="Details"
              >
                <span className="block">
                  {ev.eventType === "DAY_CAMP"
                    ? `Tagesmaßnahme · ${ev.durationHours ?? 0} Std./Tag`
                    : `Übernachtungsfreizeit · ${ev.overnightCount ?? 0} Nächte`}
                  {days.length > 1 ? ` (${days.length} Tage zusammengefasst)` : ""}
                </span>
                {ev.location && <span className="block mt-1">Ort: {ev.location}</span>}
                {ev.manager && <span className="block mt-1">Leitung: {ev.manager.name}</span>}
              </InfoTip>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">{ev.title}</h1>
            <p className="text-sm text-muted tabular-nums">
              {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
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
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Zuschuss (gesichert)</p>
            <InfoTip label="Zuschuss-Details" align="right">
              Enthält nur unterschriebene, förderfähige Personen. Maximal möglich bei vollständigen Unterschriften: {eur(subsidy.expected)}.
            </InfoTip>
          </div>
          <p
            className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg"
            data-testid="subsidy-secured"
          >
            {eur(subsidy.secured)}
          </p>
          {!ev.isLocked && !compliance.eventEligible ? (
            <p className="mt-1 text-xs text-muted">
              Fördervoraussetzungen noch nicht erfüllt
            </p>
          ) : subsidy.expected > subsidy.secured ? (
            <p className="mt-1 text-xs text-muted tabular-nums">
              max. {eur(subsidy.expected)} möglich
            </p>
          ) : null}
        </div>

        <div className={`${panelClasses} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Personen</p>
            <InfoTip label="Betreuungsschlüssel & Förderregeln" align="right">
              Regelwerk {program.shortName}: Betreuungsschlüssel 1:{program.limits.participantsPerSupervisor} mit gültiger Lizenz, mind. {program.limits.minParticipants} Teilnehmende ({program.limits.minAge}–{program.limits.maxAge - 1} Jahre).
            </InfoTip>
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
            {nParticipants}{" "}
            <span className="text-sm font-normal text-muted">Teilnehmende</span>
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {nSupervisors} Betreuende
            {missingSupervisors > 0 && (
              <span className="ml-1.5 text-warning font-medium">
                ({missingSupervisors} {missingSupervisors === 1 ? "fehlt" : "fehlen"})
              </span>
            )}
          </p>
        </div>

        <div className={`${panelClasses} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Einreichungsfrist</p>
            <InfoTip label="Frist-Details" align="right">
              Der Antrag muss spätestens {program.limits.submissionWeeks} Wochen nach Maßnahmenende bei {program.shortName} eingereicht werden.
            </InfoTip>
          </div>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
            {ev.submissionDeadline ? formatDateDe(ev.submissionDeadline) : "—"}
          </p>
        </div>
      </div>

      <ComplianceChecklist result={compliance} compact />

      {outOfRegionCount > 0 && (
        <div className="rounded-lg border border-border bg-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            <strong className="font-medium text-fg">{outOfRegionCount}</strong> Teilnehmende wohnen außerhalb ({program.region})
            {kjrOutCount > 0 ? ` — davon ${kjrOutCount} im Landkreis München (KJR)` : ""}. Im {program.shortName}-PDF werden sie ausgeblendet.
          </span>
          <Link
            href={`/events/${ev.id}/split`}
            className="font-medium text-fg underline underline-offset-4 hover:text-accent transition-colors"
          >
            Aufteilen &amp; separates PDF laden
          </Link>
        </div>
      )}

      <AttendanceBoardClient
        eventId={ev.id}
        days={days}
        isLocked={ev.isLocked}
        rows={rows}
        pool={pool}
        missingSupervisors={missingSupervisors}
        fundingBodyShortName={program.shortName}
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
