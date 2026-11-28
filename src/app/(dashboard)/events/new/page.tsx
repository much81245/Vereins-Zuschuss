// src/app/(dashboard)/events/new/page.tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewEventForm } from "@/components/events/NewEventForm";

export default function NewEventPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zu den Maßnahmen
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">
          Neue Maßnahme anlegen
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Die 6-Wochen-Einreichungsfrist wird automatisch ab dem Enddatum
          berechnet.
        </p>
      </div>

      <NewEventForm />
    </div>
  );
}
