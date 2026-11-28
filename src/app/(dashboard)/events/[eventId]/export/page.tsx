// src/app/(dashboard)/events/[eventId]/export/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ShieldCheck, AlertTriangle, Eye, Lock, Mail } from "lucide-react";
import { auth } from "@/lib/auth";
import { verifyEventIntegrity } from "@/actions/signature.actions";
import { formatDateDe, loadEventBundle } from "@/lib/events/eventData";
import { ComplianceChecklist } from "@/components/events/ComplianceChecklist";
import { SubmitApplicationForm } from "@/components/events/SubmitApplicationForm";
import { isMailConfigured } from "@/lib/mail";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function ExportContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const bundle = await loadEventBundle(eventId, session!.user.clubId);
  if (!bundle) notFound();
  const { event: ev, compliance, subsidy, program, people } = bundle;
  const integrity = await verifyEventIntegrity(eventId, session!.user.clubId);
  const isAdmin = session!.user.role !== "TRAINER";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zur Maßnahme
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Zuschussantrag — {ev.title}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {program.name} · Formular „Teilnahmeliste für überfachliche Maßnahmen“ wird automatisch mit{" "}
          {people.length} Personen und ihren Unterschriften befüllt.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Antragsvorschau */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Beantragter Zuschuss</p>
                <p className="text-3xl font-bold text-slate-900">{eur(subsidy.secured)}</p>
                <p className="text-xs text-slate-500">
                  von rechnerisch {eur(subsidy.expected)} ({compliance.eligibleParticipantIds.length} förderfähige &
                  unterschriebene Teilnehmende)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/events/${eventId}/pdf?inline=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-4 w-4" />
                  Vorschau
                </a>
                <a
                  href={`/api/events/${eventId}/pdf`}
                  data-testid="download-pdf"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  PDF herunterladen
                </a>
              </div>
            </div>
            {!ev.isLocked && (
              <p className="text-xs text-slate-500">
                Solange der Antrag nicht eingereicht ist, enthält das PDF den Vermerk „Entwurf“.
              </p>
            )}
          </div>

          {ev.isLocked ? (
            <div className="rounded-2xl border border-slate-300 bg-slate-900 text-white p-6 space-y-2">
              <p className="font-semibold flex items-center gap-2">
                <Lock className="h-5 w-5" /> Eingereicht am {ev.submittedAt ? formatDateDe(ev.submittedAt) : "—"}
              </p>
              <p className="text-sm text-slate-300">
                Unterschrieben von {ev.submitterName} ({ev.submitterRole})
                {ev.submittedTo ? (
                  <>
                    {" "}
                    · <Mail className="inline h-3.5 w-3.5" /> {ev.submittedTo}
                  </>
                ) : null}
              </p>
              <p className="text-xs font-mono text-slate-400 break-all">Datensatz-Hash: {ev.integrityHash}</p>
            </div>
          ) : isAdmin ? (
            <SubmitApplicationForm
              eventId={eventId}
              defaultName={session!.user.name ?? ""}
              defaultRole="Vorstand / Jugendleitung"
              defaultRecipient={program.submissionEmail ?? ""}
              canSubmit={compliance.readyToSubmit}
              blockingReasons={compliance.checks.filter((c) => c.status === "error").map((c) => `${c.label}: ${c.detail}`)}
            />
          ) : (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
              Die Einreichung unterschreibt die Vereinsvertretung (Vereins-Admin). Als Übungsleiter/in
              kannst du die Liste vorbereiten und das PDF herunterladen.
            </div>
          )}
          {!isMailConfigured() && !ev.isLocked && (
            <p className="text-xs text-slate-500">
              Demo-Modus: Ohne SMTP-Konfiguration wird der E-Mail-Versand simuliert und protokolliert.
            </p>
          )}

          {/* Integrität */}
          <div
            className={`rounded-2xl border p-5 shadow-sm ${
              integrity.valid ? "border-green-200 bg-white" : "border-red-300 bg-red-50"
            }`}
          >
            <div className="flex items-center gap-3">
              {integrity.valid ? (
                <ShieldCheck className="h-7 w-7 text-green-600" />
              ) : (
                <AlertTriangle className="h-7 w-7 text-red-600" />
              )}
              <div>
                <h2 className="font-semibold text-slate-900">Certificate of Integrity</h2>
                <p className="text-sm text-slate-600">
                  {integrity.valid
                    ? `${integrity.details.length} Unterschriften – Hash-Kette lückenlos verifiziert.`
                    : "Achtung: Mindestens ein Hash in der Kette weicht ab!"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <ComplianceChecklist result={compliance} />
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Beizufügende Unterlagen</h3>
            <ul className="mt-2 text-xs text-slate-600 list-disc pl-5 space-y-1">
              {program.requiredDocuments.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EventExportPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />}>
      <ExportContentFromParams params={params} />
    </Suspense>
  );
}

async function ExportContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <ExportContent eventId={eventId} />;
}
