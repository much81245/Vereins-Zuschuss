// src/app/(dashboard)/participants/[participantId]/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, MapPin, Calendar } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import {
  ConsentForm,
  LicenseForm,
} from "@/components/participants/ParticipantDetailForms";
import { PrivacyPanel } from "@/components/participants/PrivacyPanel";
import { badgeClasses, panelClasses } from "@/components/ui/primitives";

function formatDateDe(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  const iso = s.split("T")[0] ?? s;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

const LICENSE_LABELS: Record<string, string> = {
  JULEICA: "Juleica",
  UEBUNGSLEITER_C: "Übungsleiter C",
  TRAINER_C: "Trainer C",
  TRAINER_B: "Trainer B",
  FIRST_AID: "Erste-Hilfe-Nachweis",
};

async function ParticipantDetailContent({
  participantId,
}: {
  participantId: string;
}) {
  const session = await auth();
  const participant = await db.orm.public.Participant
    .where({ id: participantId, clubId: session!.user.clubId })
    .include("consent")
    .include("licenses", (l) => l.orderBy((x) => x.issuedAt.desc()))
    .first();

  if (!participant) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link
          href="/participants"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors duration-150"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Zurück zu den Mitgliedern
        </Link>

        <div className={`${panelClasses} p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-fg">
                {participant.firstName} {participant.lastName}
              </h1>
              <div className="flex flex-wrap gap-4 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="size-4 text-muted" strokeWidth={1.75} />
                  Geb. {formatDateDe(participant.dateOfBirth)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-muted" strokeWidth={1.75} />
                  {participant.street}, {participant.zip} {participant.city}
                </span>
              </div>
            </div>

            <span className={badgeClasses("accent")}>
              {participant.municipalityType === "STADT_MUENCHEN"
                ? "MSJ (Stadt München)"
                : participant.municipalityType === "LANDKREIS"
                ? "KJR (München-Land)"
                : "Sonstiger Wohnort"}
            </span>
          </div>
        </div>
      </div>

      {/* Bestehende Lizenzen */}
      {participant.licenses.length > 0 && (
        <div className={`${panelClasses} overflow-hidden`}>
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <Award className="size-4 text-muted" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold text-fg">Hinterlegte Qualifikationen</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border h-9 text-xs font-medium text-muted text-left">
                <th className="px-4 font-medium">Lizenztyp</th>
                <th className="px-4 font-medium">Nummer</th>
                <th className="px-4 font-medium text-right">Ausgestellt / Gültig bis</th>
              </tr>
            </thead>
            <tbody>
              {participant.licenses.map((lic) => (
                <tr
                  key={lic.id}
                  className="h-10 border-b border-border last:border-b-0 hover:bg-subtle transition-colors duration-150"
                >
                  <td className="px-4 font-medium text-fg">
                    {LICENSE_LABELS[lic.type] ?? lic.type}
                  </td>
                  <td className="px-4 text-xs text-muted font-mono">
                    {lic.licenseNumber ? `#${lic.licenseNumber}` : "—"}
                  </td>
                  <td className="px-4 text-right text-xs text-muted tabular-nums">
                    {formatDateDe(lic.issuedAt)}
                    {lic.expiresAt ? ` · bis ${formatDateDe(lic.expiresAt)}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ConsentForm
          participantId={participant.id}
          currentStatus={participant.consent?.status ?? null}
          currentGuardian={participant.consent?.guardianName ?? null}
        />
        <LicenseForm participantId={participant.id} />
      </div>

      <PrivacyPanel
        participantId={participant.id}
        name={`${participant.firstName} ${participant.lastName}`}
      />
    </div>
  );
}

export default function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
      <ParticipantDetailContentFromParams params={params} />
    </Suspense>
  );
}

async function ParticipantDetailContentFromParams({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  const { participantId } = await params;
  return <ParticipantDetailContent participantId={participantId} />;
}
