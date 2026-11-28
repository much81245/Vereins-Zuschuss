// src/app/(dashboard)/events/[eventId]/split/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building, Trees, HelpCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { splitParticipantsByMunicipality } from "@/lib/subsidy/municipalityDetector";

async function SplitContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session!.user.clubId })
    .first();

  if (!ev) notFound();

  const attendances = await db.orm.public.DailyAttendance
    .where({ eventId })
    .include("participant", (p) =>
      p.select("id", "firstName", "lastName", "zip", "city", "street")
    )
    .all();

  // Eindeutige Personen pro Maßnahme
  const uniqueMap = new Map<
    string,
    {
      id: string;
      firstName: string;
      lastName: string;
      zip: string;
      city: string;
      street: string;
      role: string;
    }
  >();

  for (const a of attendances) {
    if (!a.participant) continue;
    if (!uniqueMap.has(a.participant.id)) {
      uniqueMap.set(a.participant.id, {
        id: a.participant.id,
        firstName: a.participant.firstName,
        lastName: a.participant.lastName,
        zip: a.participant.zip,
        city: a.participant.city,
        street: a.participant.street,
        role: a.participantType === "SUPERVISOR" ? "Betreuer/in" : "Teilnehmer/in",
      });
    }
  }

  const { msj, kjr, other } = splitParticipantsByMunicipality(
    Array.from(uniqueMap.values())
  );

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
        <h1 className="text-2xl font-bold text-slate-900">
          Stadt- / Landkreis-Splitter — {ev.title}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Automatische Aufteilung anhand der Wohnort-PLZ für getrennte
          Förderanträge bei MSJ und KJR München-Land.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SplitCard
          title="Liste 1: MSJ (Stadt München)"
          subtitle="PLZ 80331 – 81929"
          icon={<Building className="h-5 w-5 text-blue-600" />}
          badgeClass="bg-blue-50 text-blue-700 border-blue-200"
          items={msj}
        />
        <SplitCard
          title="Liste 2: KJR (Landkreis München)"
          subtitle="Gemeinden im Landkreis München"
          icon={<Trees className="h-5 w-5 text-emerald-600" />}
          badgeClass="bg-emerald-50 text-emerald-700 border-emerald-200"
          items={kjr}
        />
      </div>

      {other.length > 0 && (
        <SplitCard
          title="Sonstige Wohnorte (nicht MSJ / KJR München-Land)"
          subtitle="Prüfen, ob ggf. ein anderer Kreisjugendring zuständig ist"
          icon={<HelpCircle className="h-5 w-5 text-slate-500" />}
          badgeClass="bg-slate-100 text-slate-700 border-slate-200"
          items={other}
        />
      )}
    </div>
  );
}

function SplitCard({
  title,
  subtitle,
  icon,
  badgeClass,
  items,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badgeClass: string;
  items: Array<{
    id: string;
    firstName: string;
    lastName: string;
    zip: string;
    city: string;
    street: string;
    role: string;
  }>;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {icon}
          <div>
            <h2 className="font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${badgeClass}`}
        >
          {items.length} Personen
        </span>
      </div>

      {items.length === 0 ? (
        <p className="p-6 text-sm text-slate-500 text-center">
          Keine Personen in dieser Kategorie.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((p) => (
            <li
              key={p.id}
              className="px-5 py-3 flex items-center justify-between text-sm"
            >
              <div>
                <p className="font-medium text-slate-900">
                  {p.lastName}, {p.firstName}
                </p>
                <p className="text-xs text-slate-500">
                  {p.street}, {p.zip} {p.city}
                </p>
              </div>
              <span className="text-xs text-slate-500">{p.role}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function EventSplitPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {

  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      }
    >
      <SplitContentFromParams params={params} />
    </Suspense>
  );
}

async function SplitContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <SplitContent eventId={eventId} />;
}
