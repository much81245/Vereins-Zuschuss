// src/app/(dashboard)/events/new/page.tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewEventForm } from "@/components/events/NewEventForm";

export default function NewEventPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors duration-150"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Zurück zu den Maßnahmen
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Neue Maßnahme anlegen
        </h1>
        <p className="text-sm text-muted">
          Die 6-Wochen-Einreichungsfrist wird automatisch ab dem Enddatum berechnet.
        </p>
      </div>

      <NewEventForm />
    </div>
  );
}
