// src/components/events/NewEventForm.tsx
"use client";

import { useActionState, useState } from "react";
import { CalendarPlus, AlertCircle } from "lucide-react";
import { createEvent, type EventActionState } from "@/actions/event.actions";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import {
  buttonClasses,
  inputClasses,
  panelClasses,
  selectClasses,
  textareaClasses,
} from "@/components/ui/primitives";

export function NewEventForm() {
  const [state, formAction, isPending] = useActionState<
    EventActionState | undefined,
    FormData
  >(createEvent, undefined);

  const [eventType, setEventType] = useState<"DAY_CAMP" | "OVERNIGHT_CAMP">(
    "DAY_CAMP"
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [overnightCount, setOvernightCount] = useState("5");

  function syncOvernights(start: string, end: string) {
    if (!start || !end) return;
    const diffDays = Math.round(
      (new Date(`${end}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) /
        86_400_000
    );
    if (diffDays >= 1) {
      setOvernightCount(String(Math.min(21, diffDays)));
    }
  }

  return (
    <form
      action={formAction}
      className={`${panelClasses} p-6 space-y-4 max-w-2xl`}
    >
      {state?.error && (
        <div className="flex items-center gap-2 rounded-md bg-danger/10 border border-danger/25 px-3 py-2 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-1">
        <label className="block text-sm font-medium text-fg">
          Bezeichnung der Maßnahme *
        </label>
        <input
          name="title"
          type="text"
          required
          placeholder="z. B. Sommer-Jugendfreizeit Ammersee 2026"
          className={inputClasses}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Art der Maßnahme *
          </label>
          <select
            name="eventType"
            value={eventType}
            onChange={(e) =>
              setEventType(e.target.value as "DAY_CAMP" | "OVERNIGHT_CAMP")
            }
            className={`${selectClasses} w-full`}
          >
            <option value="DAY_CAMP">Tagesmaßnahme (5,00 € / Tag, ab 2 Std.)</option>
            <option value="OVERNIGHT_CAMP">
              Übernachtungsfreizeit (12,00 € / Nacht)
            </option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Förderträger *
          </label>
          <select
            name="fundingBody"
            defaultValue="MSJ"
            className={`${selectClasses} w-full`}
          >
            <option value="MSJ">MSJ — Münchner Sportjugend</option>
            <option value="BSJ">BSJ — Bayerische Sportjugend</option>
            <option value="KJR">KJR — Kreisjugendring München-Land</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Startdatum *
          </label>
          <DatePickerInput
            name="startDate"
            value={startDate}
            onChange={(val) => {
              setStartDate(val);
              const nextEnd = !endDate || endDate < val ? val : endDate;
              if (nextEnd !== endDate) setEndDate(nextEnd);
              syncOvernights(val, nextEnd);
            }}
            rangeStart={startDate}
            rangeEnd={endDate}
            required
          />
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Enddatum *
          </label>
          <DatePickerInput
            name="endDate"
            value={endDate}
            onChange={(val) => {
              setEndDate(val);
              syncOvernights(startDate, val);
            }}
            rangeStart={startDate}
            rangeEnd={endDate}
            required
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {eventType === "DAY_CAMP" ? (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-fg">
              Dauer pro Tag (Stunden, min. 2) *
            </label>
            <input
              name="durationHours"
              type="number"
              step="0.5"
              min={2}
              defaultValue={4}
              required
              className={`${inputClasses} tabular-nums`}
            />
          </div>
        ) : (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-fg">
              Anzahl Übernachtungen (max. 21 anrechenbar) *
            </label>
            <input
              name="overnightCount"
              type="number"
              min={1}
              max={21}
              value={overnightCount}
              onChange={(e) => setOvernightCount(e.target.value)}
              required
              className={`${inputClasses} tabular-nums`}
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-sm font-medium text-fg">
            Veranstaltungsort (optional)
          </label>
          <input
            name="location"
            type="text"
            placeholder="z. B. Jugendzeltplatz Herrsching"
            className={inputClasses}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-sm font-medium text-fg">
          Beschreibung / Überfachliche Jugendarbeit (optional)
        </label>
        <textarea
          name="description"
          rows={3}
          placeholder="Kurze Beschreibung des Programms (z. B. Teamspiele, Demokratiebildung, Ausflüge)…"
          className={textareaClasses}
        />
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isPending}
          className={buttonClasses("primary")}
        >
          <CalendarPlus className="size-4" strokeWidth={1.75} />
          {isPending ? "Maßnahme wird erstellt…" : "Maßnahme anlegen"}
        </button>
      </div>
    </form>
  );
}
