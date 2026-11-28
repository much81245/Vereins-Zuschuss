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
    <div className="space-y-6">
      <div>
        <Link
          href="/participants"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zu den Stammdaten
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {participant.firstName} {participant.lastName}
              </h1>
              <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  Geb. {formatDateDe(participant.dateOfBirth)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {participant.street}, {participant.zip} {participant.city}
                </span>
              </div>
            </div>

            <span className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700">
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
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Award className="h-5 w-5 text-purple-600" />
            Hinterlegte Qualifikationen
          </h2>
          <ul className="divide-y divide-slate-200">
            {participant.licenses.map((lic) => (
              <li
                key={lic.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {LICENSE_LABELS[lic.type] ?? lic.type}
                  </span>
                  {lic.licenseNumber && (
                    <span className="ml-2 text-xs text-slate-500 font-mono">
                      #{lic.licenseNumber}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  Ausgestellt: {formatDateDe(lic.issuedAt)}
                  {lic.expiresAt
                    ? ` · Gültig bis: ${formatDateDe(lic.expiresAt)}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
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
    <Suspense
      fallback={
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      }
    >
      <ParticipantDetailContentFromParams params={params} />
    </Suspense>
  );
}

async function ParticipantDetailContentFromParams({ params }: { params: Promise<{ participantId: string }> }) {
  const { participantId } = await params;
  return <ParticipantDetailContent participantId={participantId} />;
}
