// src/app/(dashboard)/participants/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ageAt } from "@/lib/subsidy/calculator";
import { formatDateDe, toIsoDate } from "@/lib/events/eventData";
import { NewParticipantForm } from "@/components/participants/NewParticipantForm";
import {
  ParticipantsListClient,
  type ParticipantListItem,
} from "@/components/participants/ParticipantsListClient";
import { buttonClasses } from "@/components/ui/primitives";

async function ParticipantsContent() {
  const session = await auth();
  const clubId = session!.user.clubId;
  const now = new Date();

  const rows = await db.orm.public.Participant
    .where({ clubId })
    .include("consent", (c) => c.select("status"))
    .include("licenses", (l) => l.select("id", "isActive"))
    .orderBy([(p) => p.lastName.asc(), (p) => p.firstName.asc()])
    .all();

  const items: ParticipantListItem[] = rows.map((p) => {
    const dobIso = toIsoDate(p.dateOfBirth);
    const age = ageAt(new Date(`${dobIso}T00:00:00Z`), now);
    return {
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      dateOfBirth: formatDateDe(p.dateOfBirth),
      age,
      email: p.email ?? null,
      zip: p.zip,
      city: p.city,
      municipalityType: p.municipalityType,
      consentStatus: p.consent?.status ?? null,
      licenseCount: p.licenses.filter((l) => l.isActive).length,
    };
  });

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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-fg">Mitglieder</h1>
        <Link href="/participants/import" className={buttonClasses("secondary")}>
          <UploadCloud className="size-4" strokeWidth={1.75} />
          Liste importieren
        </Link>
      </div>

      <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
        <ParticipantsContent />
      </Suspense>
    </div>
  );
}
