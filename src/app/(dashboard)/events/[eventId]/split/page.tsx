// src/app/(dashboard)/events/[eventId]/split/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building, Trees, HelpCircle, Download } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { splitParticipantsByMunicipality } from "@/lib/subsidy/municipalityDetector";
import {
  badgeClasses,
  buttonClasses,
  panelClasses,
  type BadgeTone,
} from "@/components/ui/primitives";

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
          Stadt- / Landkreis-Splitter — {ev.title}
        </h1>
        <p className="text-sm text-muted">
          Automatische Aufteilung anhand der Wohnort-PLZ für getrennte
          Förderanträge bei MSJ und KJR München-Land.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SplitCard
          title="Liste 1: MSJ (Stadt München)"
          subtitle="PLZ 80331 – 81929"
          icon={<Building className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="accent"
          items={msj}
          pdfHref={`/api/events/${eventId}/pdf?scope=MSJ`}
        />
        <SplitCard
          title="Liste 2: KJR (Landkreis München)"
          subtitle="Gemeinden im Landkreis München"
          icon={<Trees className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="info"
          items={kjr}
          pdfHref={`/api/events/${eventId}/pdf?scope=KJR`}
        />
      </div>

      {other.length > 0 && (
        <SplitCard
          title="Sonstige Wohnorte (nicht MSJ / KJR München-Land)"
          subtitle="Prüfen, ob ggf. ein anderer Kreisjugendring zuständig ist"
          icon={<HelpCircle className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="neutral"
          items={other}
          pdfHref={`/api/events/${eventId}/pdf?scope=OTHER`}
        />
      )}
    </div>
  );
}

function SplitCard({
  title,
  subtitle,
  icon,
  badgeTone,
  items,
  pdfHref,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badgeTone: BadgeTone;
  items: Array<{
    id: string;
    firstName: string;
    lastName: string;
    zip: string;
    city: string;
    street: string;
    role: string;
  }>;
  pdfHref?: string;
}) {
  const hasParticipant = items.some((i) => i.role === "Teilnehmer/in");
  return (
    <div className={`${panelClasses} overflow-hidden`}>
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <h2 className="text-sm font-semibold text-fg">{title}</h2>
            <p className="text-xs text-muted">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={badgeClasses(badgeTone, "tabular-nums")}>
            {items.length} Personen
          </span>
          {pdfHref && hasParticipant && (
            <a href={pdfHref} className={buttonClasses("secondary", "h-7 px-2.5 text-xs")}>
              <Download className="size-3.5" strokeWidth={1.75} />
              PDF
            </a>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="p-6 text-sm text-muted">
          Keine Personen in dieser Kategorie.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border h-9 text-xs font-medium text-muted text-left">
              <th className="px-4 font-medium">Name</th>
              <th className="px-4 font-medium">Adresse</th>
              <th className="px-4 font-medium text-right">Rolle</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr
                key={p.id}
                className="h-10 border-b border-border last:border-b-0 hover:bg-subtle transition-colors duration-150"
              >
                <td className="px-4 font-medium text-fg">
                  {p.lastName}, {p.firstName}
                </td>
                <td className="px-4 text-xs text-muted">
                  {p.street}, {p.zip} {p.city}
                </td>
                <td className="px-4 text-right text-xs text-muted">{p.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
    <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
      <SplitContentFromParams params={params} />
    </Suspense>
  );
}

async function SplitContentFromParams({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <SplitContent eventId={eventId} />;
}
