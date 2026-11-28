// src/app/(dashboard)/participants/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { NewParticipantForm } from "@/components/participants/NewParticipantForm";
import {
  ParticipantsListClient,
  type ParticipantListItem,
} from "@/components/participants/ParticipantsListClient";

function formatDateDe(val: unknown): string {
  const s = val instanceof Date ? val.toISOString() : String(val);
  const iso = s.split("T")[0] ?? s;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return iso;
}

async function ParticipantsContent() {
  const session = await auth();
  const clubId = session!.user.clubId;

  const rows = await db.orm.public.Participant
    .where({ clubId })
    .include("consent", (c) => c.select("status"))
    .include("licenses", (l) => l.select("id", "isActive"))
    .orderBy([(p) => p.lastName.asc(), (p) => p.firstName.asc()])
    .all();

  const items: ParticipantListItem[] = rows.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    dateOfBirth: formatDateDe(p.dateOfBirth),
    zip: p.zip,
    city: p.city,
    municipalityType: p.municipalityType,
    consentStatus: p.consent?.status ?? null,
    licenseCount: p.licenses.filter((l) => l.isActive).length,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-7">
        <ParticipantsListClient participants={items} />
      </div>
      <div className="lg:col-span-5">
        <NewParticipantForm />
      </div>
    </div>
  );
}

export default function ParticipantsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Teilnehmende & Betreuende
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            DSGVO-konforme Stammdaten mit automatischer MSJ/KJR-Erkennung und
            U16-Einwilligungsstatus.
          </p>
        </div>
        <Link
          href="/participants/import"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <UploadCloud className="h-4 w-4" />
          Excel / PDF / Foto importieren
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
        }
      >
        <ParticipantsContent />
      </Suspense>
    </div>
  );
}
