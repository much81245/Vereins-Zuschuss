// src/app/(dashboard)/events/[eventId]/split/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building, Trees, HelpCircle, Download } from "lucide-react";
import { auth } from "@/lib/auth";
import { loadEventBundle } from "@/lib/events/eventData";
import { optimizeSplitWithSupervisors } from "@/lib/subsidy/municipalityDetector";
import {
  badgeClasses,
  buttonClasses,
  panelClasses,
  type BadgeTone,
} from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

async function SplitContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const bundle = await loadEventBundle(eventId, session!.user.clubId);
  if (!bundle) notFound();
  const { event: ev, people } = bundle;

  const split = optimizeSplitWithSupervisors(people, {
    eventType: ev.eventType,
    overnightCount: ev.overnightCount,
    primaryFundingBody: ev.fundingBody,
  });

  const toRows = (bucket: { participants: typeof people; supervisors: typeof people }) => [
    ...bucket.supervisors.map((p) => ({
      id: `sup-${p.participantId}`,
      firstName: p.firstName,
      lastName: p.lastName,
      zip: p.zip,
      city: p.city,
      street: p.street,
      role: p.hasAcceptedLicense ? "Betreuer/in (Lizenz)" : "Betreuer/in",
      isSupervisor: true,
    })),
    ...bucket.participants.map((p) => ({
      id: `part-${p.participantId}`,
      firstName: p.firstName,
      lastName: p.lastName,
      zip: p.zip,
      city: p.city,
      street: p.street,
      role: "Teilnehmer/in",
      isSupervisor: false,
    })),
  ];

  const msjItems = toRows(split.msj);
  const kjrItems = toRows(split.kjr);
  const otherItems = toRows(split.other);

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
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">
              Stadt- / Landkreis-Splitter — {ev.title}
            </h1>
            <p className="text-sm text-muted">
              Teilnehmende werden nach Wohnort-PLZ getrennt; lizenzierte Betreuende werden
              wohnortunabhängig für den maximalen Gesamtertrag zugeteilt.
            </p>
          </div>
          <div className={`${panelClasses} px-4 py-2.5 text-right`}>
            <p className="text-xs text-muted">Maximaler Gesamtertrag (MSJ + KJR)</p>
            <p className="text-lg font-semibold tabular-nums text-fg">
              {eur(split.totalOptimizedEur)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SplitCard
          title="Liste 1: MSJ (Stadt München)"
          subtitle={`PLZ 80331 – 81929 · Zuschuss: ${eur(split.msj.subsidyEur)}`}
          icon={<Building className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="accent"
          items={msjItems}
          pdfHref={`/api/events/${eventId}/pdf?scope=MSJ`}
        />
        <SplitCard
          title="Liste 2: KJR (Landkreis München)"
          subtitle={`Gemeinden im Landkreis München · Zuschuss: ${eur(split.kjr.subsidyEur)}`}
          icon={<Trees className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="info"
          items={kjrItems}
          pdfHref={`/api/events/${eventId}/pdf?scope=KJR`}
        />
      </div>

      {otherItems.length > 0 && (
        <SplitCard
          title="Sonstige Wohnorte (nicht MSJ / KJR München-Land)"
          subtitle="Prüfen, ob ggf. ein anderer Kreisjugendring zuständig ist"
          icon={<HelpCircle className="size-4 text-muted" strokeWidth={1.75} />}
          badgeTone="neutral"
          items={otherItems}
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
    isSupervisor: boolean;
  }>;
  pdfHref?: string;
}) {
  const hasParticipant = items.some((i) => !i.isSupervisor);
  return (
    <div className={`${panelClasses} overflow-hidden`}>
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <h2 className="text-sm font-semibold text-fg">{title}</h2>
            <p className="text-xs text-muted tabular-nums">{subtitle}</p>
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
