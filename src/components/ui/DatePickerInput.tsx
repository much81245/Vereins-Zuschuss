// src/components/ui/DatePickerInput.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { cn, inputClasses } from "@/components/ui/primitives";

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

function toIso(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatDe(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function parseMonth(iso: string): { year: number; month: number } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m] = iso.split("-").map(Number);
    return { year: y!, month: m! - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export function DatePickerInput({
  name,
  value,
  onChange,
  required,
  rangeStart,
  rangeEnd,
  placeholder = "Datum wählen…",
}: {
  name: string;
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  rangeStart?: string;
  rangeEnd?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const initial = parseMonth(value || rangeStart || "");
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  function openCalendar() {
    const target = parseMonth(value || rangeStart || "");
    setViewYear(target.year);
    setViewMonth(target.month);
    setOpen((v) => !v);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  // Montag = 0 .. Sonntag = 6
  const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();
  const todayIso = toIso(today.getFullYear(), today.getMonth(), today.getDate());

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={openCalendar}
        aria-expanded={open}
        className={cn(
          inputClasses,
          "flex items-center justify-between text-left cursor-pointer tabular-nums"
        )}
      >
        <span className={value ? "text-fg" : "text-muted"}>
          {value ? formatDe(value) : placeholder}
        </span>
        <Calendar className="size-4 text-muted shrink-0" strokeWidth={1.75} />
      </button>
      {required && !value && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Kalender"
          className="absolute left-0 top-full mt-2 z-50 w-[340px] sm:w-[400px] rounded-lg border border-border bg-surface p-5 shadow-lg"
        >
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Vorheriger Monat"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:text-fg hover:bg-subtle transition-colors cursor-pointer"
            >
              <ChevronLeft className="size-5" strokeWidth={1.75} />
            </button>
            <span className="text-base font-semibold text-fg tabular-nums">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Nächster Monat"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted hover:text-fg hover:bg-subtle transition-colors cursor-pointer"
            >
              <ChevronRight className="size-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="h-9 flex items-center justify-center text-xs font-medium text-muted"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((day, idx) => {
              if (day === null) return <div key={`e-${idx}`} className="h-11" />;
              const iso = toIso(viewYear, viewMonth, day);
              const isSelected = iso === value;
              const isInRange =
                Boolean(rangeStart && rangeEnd) &&
                iso >= rangeStart! &&
                iso <= rangeEnd! &&
                !isSelected;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    "h-11 w-full rounded-md text-base tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                    isSelected
                      ? "bg-accent text-white font-semibold"
                      : isInRange
                      ? "bg-accent-soft text-fg font-medium"
                      : "text-fg hover:bg-subtle",
                    isToday && !isSelected && "ring-1 ring-border font-semibold"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
