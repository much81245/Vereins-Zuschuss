// src/components/events/NewEventForm.tsx
"use client";

import { useActionState, useState } from "react";
import { CalendarPlus, AlertCircle } from "lucide-react";
import { createEvent, type EventActionState } from "@/actions/event.actions";

export function NewEventForm() {
  const [state, formAction, isPending] = useActionState<
    EventActionState | undefined,
    FormData
  >(createEvent, undefined);

  const [eventType, setEventType] = useState<"DAY_CAMP" | "OVERNIGHT_CAMP">(
    "DAY_CAMP"
  );

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 max-w-2xl"
    >
      {state?.error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Bezeichnung der Maßnahme *
        </label>
        <input
          name="title"
          type="text"
          required
          placeholder="z. B. Sommer-Jugendfreizeit Ammersee 2026"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Art der Maßnahme *
          </label>
          <select
            name="eventType"
            value={eventType}
            onChange={(e) =>
              setEventType(e.target.value as "DAY_CAMP" | "OVERNIGHT_CAMP")
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="DAY_CAMP">Tagesmaßnahme (5,00 € / Tag, ab 2 Std.)</option>
            <option value="OVERNIGHT_CAMP">
              Übernachtungsfreizeit (12,00 € / Nacht)
            </option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Förderträger *
          </label>
          <select
            name="fundingBody"
            defaultValue="MSJ"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="MSJ">MSJ — Münchner Sportjugend</option>
            <option value="BSJ">BSJ — Bayerische Sportjugend</option>
            <option value="KJR">KJR — Kreisjugendring München-Land</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Startdatum *
          </label>
          <input
            name="startDate"
            type="date"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Enddatum *
          </label>
          <input
            name="endDate"
            type="date"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {eventType === "DAY_CAMP" ? (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Dauer pro Tag (Stunden, min. 2) *
            </label>
            <input
              name="durationHours"
              type="number"
              step="0.5"
              min={2}
              defaultValue={4}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Anzahl Übernachtungen (max. 21 anrechenbar) *
            </label>
            <input
              name="overnightCount"
              type="number"
              min={1}
              max={21}
              defaultValue={5}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Veranstaltungsort (optional)
          </label>
          <input
            name="location"
            type="text"
            placeholder="z. B. Jugendzeltplatz Herrsching"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Beschreibung / Überfachliche Jugendarbeit (optional)
        </label>
        <textarea
          name="description"
          rows={3}
          placeholder="Kurze Beschreibung des Programms (z. B. Teamspiele, Demokratiebildung, Ausflüge)…"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <CalendarPlus className="h-4 w-4" />
        {isPending ? "Maßnahme wird erstellt…" : "Maßnahme anlegen"}
      </button>
    </form>
  );
}
