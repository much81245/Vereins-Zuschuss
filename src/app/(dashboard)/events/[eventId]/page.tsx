// src/app/(dashboard)/events/[eventId]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Euro,
  Split,
  FileText,
  Clock,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { checkSupervisorRatio } from "@/lib/subsidy/calculator";
import {
  AttendanceBoardClient,
  type AttendanceRowItem,
} from "@/components/events/AttendanceBoardClient";

function formatDateDe(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  const iso = s.split("T")[0] ?? s;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

function toIsoDate(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  return s.split("T")[0] ?? s;
}

async function EventDetailContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session!.user.clubId })
    .first();

  if (!ev) notFound();

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .include("participant", (p) =>
      p.select("firstName", "lastName").include("licenses", (l) =>
        l.select("type", "isActive", "expiresAt")
      )
    )
    .include("signature", (s) => s.select("signatureHash", "signedAt"))
    .orderBy((a) => a.date.asc())
    .all();

  const startIso = toIsoDate(ev.startDate);

  // Eindeutige Teilnehmer & lizenzierte Betreuer für 1:15 Betreuungsschlüssel-Checker
  const participantIds = new Set(
    attendances
      .filter((a) => a.participantType === "PARTICIPANT")
      .map((a) => a.participantId)
  );

  const licensedSupervisorIds = new Set(
    attendances
      .filter((a) => {
        if (a.participantType !== "SUPERVISOR" || !a.participant) return false;
        return a.participant.licenses.some(
          (l) =>
            l.isActive &&
            (l.type === "JULEICA" ||
              l.type === "UEBUNGSLEITER_C" ||
              l.type === "TRAINER_B" ||
              l.type === "TRAINER_C") &&
            (!l.expiresAt || new Date(String(l.expiresAt)) >= new Date())
        );
      })
      .map((a) => a.participantId)
  );

  const ratioCheck = checkSupervisorRatio(
    participantIds.size,
    licensedSupervisorIds.size
  );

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
      signatureHashPreview: a.signature
        ? a.signature.signatureHash.substring(0, 8).toUpperCase()
        : null,
      signedAt: a.signature ? String(a.signature.signedAt) : null,
    }));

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
                {ev.fundingBody}
              </span>
              <span className="text-xs text-slate-500">
                {ev.eventType === "DAY_CAMP"
                  ? `Tagesmaßnahme (${ev.durationHours ?? 0} Std./Tag)`
                  : `Übernachtungsfreizeit (${ev.overnightCount ?? 0} Nächte)`}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{ev.title}</h1>
            <p className="text-sm text-slate-500 mt-1">
              {formatDateDe(ev.startDate)} – {formatDateDe(ev.endDate)}
              {ev.location ? ` · ${ev.location}` : ""}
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
              <FileText className="h-4 w-4" />
              PDF/A & Audit
            </Link>
          </div>
        </div>
      </div>

      {/* KPI & Prüf-Leiste */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Berechneter Zuschuss</span>
            <Euro className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {Number(ev.calculatedTotal ?? 0).toFixed(2)} €
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {participantIds.size} Teilnehmende · {licensedSupervisorIds.size}{" "}
            lizenzierte Betreuer
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            ratioCheck.isCompliant
              ? "border-green-200 bg-green-50/70"
              : "border-amber-300 bg-amber-50"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <span
              className={
                ratioCheck.isCompliant ? "text-green-800" : "text-amber-900"
              }
            >
              Betreuungsschlüssel (1:15)
            </span>
            {ratioCheck.isCompliant ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
          </div>
          <p
            className={`mt-2 text-sm font-semibold ${
              ratioCheck.isCompliant ? "text-green-900" : "text-amber-900"
            }`}
          >
            {ratioCheck.isCompliant
              ? "Schlüssel erfüllt"
              : `Es fehlt ${ratioCheck.missingCount} lizenzierte/r Betreuer/in!`}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Erforderlich: {ratioCheck.requiredSupervisors} (mit Juleica /
            ÜL-Lizenz)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Einreichungsfrist (6 Wochen)</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900">
            {ev.submissionDeadline
              ? formatDateDe(ev.submissionDeadline)
              : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Spätestens 6 Wochen nach Maßnahmenende einreichen
          </p>
        </div>
      </div>

      {/* Interaktive Tagesliste + Touch-Unterschrift */}
      <AttendanceBoardClient
        eventId={ev.id}
        defaultDate={startIso}
        isLocked={ev.isLocked}
        rows={rows}
      />
    </div>
  );
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;

  return (
    <Suspense
      fallback={
        <div className="h-72 rounded-2xl bg-slate-200 animate-pulse" />
      }
    >
      <EventDetailContent eventId={eventId} />
    </Suspense>
  );
}
