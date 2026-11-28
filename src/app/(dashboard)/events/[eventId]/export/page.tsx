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
import { buttonClasses, cn, panelClasses } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function ExportContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const bundle = await loadEventBundle(eventId, session!.user.clubId);
  if (!bundle) notFound();
  const { event: ev, compliance, subsidy, program, people } = bundle;
  const integrity = await verifyEventIntegrity(eventId, session!.user.clubId);
  const isAdmin = session!.user.role !== "TRAINER";
  const outOfRegionCount = people.filter(
    (p) => p.role === "PARTICIPANT" && !p.residenceOk
  ).length;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors duration-150"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Zurück zur Maßnahme
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Zuschussantrag — {ev.title}
        </h1>
        <p className="text-sm text-muted">
          {program.name} · {people.length} Personen
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Antragsvorschau */}
          <div className={`${panelClasses} p-6 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted">Beantragter Zuschuss</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-fg">
                  {eur(subsidy.secured)}
                </p>
                <p className="text-xs text-muted mt-1 tabular-nums">
                  von rechnerisch {eur(subsidy.expected)} ({compliance.eligibleParticipantIds.length} förderfähige &amp;
                  unterschriebene Teilnehmende)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/events/${eventId}/pdf?inline=1`}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses("secondary")}
                >
                  <Eye className="size-4" strokeWidth={1.75} />
                  Vorschau
                </a>
                <a
                  href={`/api/events/${eventId}/pdf`}
                  data-testid="download-pdf"
                  className={buttonClasses(ev.isLocked || !isAdmin ? "primary" : "secondary")}
                >
                  <Download className="size-4" strokeWidth={1.75} />
                  PDF herunterladen
                </a>
              </div>
            </div>
            {!ev.isLocked && (
              <p className="text-xs text-muted">
                Solange der Antrag nicht eingereicht ist, enthält das PDF den Vermerk „Entwurf“.
              </p>
            )}
            {outOfRegionCount > 0 && (
              <p className="text-xs text-muted">
                {outOfRegionCount} Teilnehmende außerhalb ({program.region}) werden in diesem{" "}
                {program.shortName}-PDF ausgeblendet.{" "}
                <Link
                  href={`/events/${eventId}/split`}
                  className="underline underline-offset-2 text-fg hover:text-accent"
                >
                  Separates PDF unter Stadt / Landkreis
                </Link>{" "}
                ·{" "}
                <a
                  href={`/api/events/${eventId}/pdf?scope=ALL`}
                  className="underline underline-offset-2 text-fg hover:text-accent"
                >
                  Gesamtliste (alle)
                </a>
              </p>
            )}
          </div>

          {ev.isLocked ? (
            <div className="rounded-lg border border-border bg-subtle p-6 space-y-2">
              <p className="text-sm font-semibold text-fg flex items-center gap-2">
                <Lock className="size-4 text-success" strokeWidth={1.75} />
                Eingereicht am {ev.submittedAt ? formatDateDe(ev.submittedAt) : "—"}
              </p>
              <p className="text-sm text-muted">
                Unterschrieben von {ev.submitterName} ({ev.submitterRole})
                {ev.submittedTo ? (
                  <>
                    {" "}
                    · <Mail className="inline size-3.5" strokeWidth={1.75} /> {ev.submittedTo}
                  </>
                ) : null}
              </p>
              <p className="text-xs font-mono text-muted break-all">
                Datensatz-Hash: {ev.integrityHash}
              </p>
            </div>
          ) : isAdmin ? (
            <SubmitApplicationForm
              eventId={eventId}
              defaultName={session!.user.name ?? ""}
              defaultRole="Vorstand / Jugendleitung"
              defaultRecipient={program.submissionEmail ?? ""}
              canSubmit={compliance.readyToSubmit}
              blockingReasons={compliance.checks
                .filter((c) => c.status === "error")
                .map((c) => `${c.label}: ${c.detail}`)}
            />
          ) : (
            <div className="rounded-lg border border-info/30 bg-info/10 p-4 text-sm text-fg">
              Die Einreichung unterschreibt die Vereinsvertretung (Vereins-Admin). Als Übungsleiter/in
              kannst du die Liste vorbereiten und das PDF herunterladen.
            </div>
          )}

          {!isMailConfigured() && !ev.isLocked && (
            <p className="text-xs text-muted">
              Demo-Modus: Ohne SMTP-Konfiguration wird der E-Mail-Versand simuliert und protokolliert.
            </p>
          )}

          {/* Integrität */}
          <div
            className={cn(
              panelClasses,
              "p-4 flex items-center gap-3",
              integrity.valid ? "border-success/30" : "border-danger/30 bg-danger/10"
            )}
          >
            {integrity.valid ? (
              <ShieldCheck className="size-5 text-success shrink-0" strokeWidth={1.75} />
            ) : (
              <AlertTriangle className="size-5 text-danger shrink-0" strokeWidth={1.75} />
            )}
            <div>
              <h2 className="text-sm font-semibold text-fg">Certificate of Integrity</h2>
              <p className="text-xs text-muted">
                {integrity.valid
                  ? `${integrity.details.length} Unterschriften – Hash-Kette lückenlos verifiziert.`
                  : "Achtung: Mindestens ein Hash in der Kette weicht ab!"}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <ComplianceChecklist result={compliance} />
          <div className={`${panelClasses} p-4`}>
            <h3 className="text-sm font-semibold text-fg">Beizufügende Unterlagen</h3>
            <ul className="mt-2 text-xs text-muted list-disc pl-5 space-y-1">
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
    <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
      <ExportContentFromParams params={params} />
    </Suspense>
  );
}

async function ExportContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <ExportContent eventId={eventId} />;
}
