// src/components/layout/CommandPalette.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarPlus,
  Users,
  UploadCloud,
  BookOpen,
  Settings,
  User,
  Search,
  Moon,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  group: string;
  icon: typeof LayoutDashboard;
  href?: string;
  action?: () => void;
}

export function CommandPalette({
  open,
  onClose,
  isAdmin,
}: {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: "dashboard", label: "Übersicht", group: "Navigation", icon: LayoutDashboard, href: "/dashboard" },
      { id: "events", label: "Maßnahmen", group: "Navigation", icon: CalendarDays, href: "/events" },
      { id: "events-new", label: "Neue Maßnahme anlegen", group: "Aktionen", icon: CalendarPlus, href: "/events/new" },
      { id: "participants", label: "Mitglieder", group: "Navigation", icon: Users, href: "/participants" },
      { id: "participants-import", label: "Mitgliederliste importieren", group: "Aktionen", icon: UploadCloud, href: "/participants/import" },
      { id: "guide", label: "Förderrichtlinien", group: "Navigation", icon: BookOpen, href: "/guide" },
      { id: "profile", label: "Mein Profil", group: "Konto", icon: User, href: "/profile" },
    ];
    if (isAdmin) {
      base.push({ id: "settings", label: "Verein & Team", group: "Verwaltung", icon: Settings, href: "/settings" });
    }
    base.push({
      id: "theme",
      label: "Designmodus (Hell / Dunkel) umschalten",
      group: "Darstellung",
      icon: Moon,
      action: () => {
        const next = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem("theme", next ? "dark" : "light");
        } catch {
          /* ignore */
        }
      },
    });
    return base;
  }, [isAdmin]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      q
        ? items.filter(
            (i) =>
              i.label.toLowerCase().includes(q) ||
              i.group.toLowerCase().includes(q)
          )
        : items,
    [items, q]
  );

  if (!open) return null;

  function runItem(item: CommandItem) {
    onClose();
    if (item.href) router.push(item.href);
    else if (item.action) item.action();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-fg/30 pt-24 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Befehlspalette"
    >
      <div className="w-full max-w-lg rounded-lg border border-border bg-surface shadow-lg overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border px-3 h-11">
          <Search className="size-4 text-muted shrink-0" strokeWidth={1.75} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered[0]) {
                e.preventDefault();
                runItem(filtered[0]);
              }
            }}
            placeholder="Bereich oder Aktion suchen…"
            className="w-full bg-transparent text-sm text-fg placeholder:text-faint focus:outline-none"
          />
          <kbd className="rounded-sm border border-border bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-muted">
            Esc
          </kbd>
        </div>
        <ul className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted">
              Keine passenden Einträge gefunden.
            </li>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => runItem(item)}
                    className="w-full h-9 px-2.5 rounded-md flex items-center justify-between gap-2 text-sm text-fg hover:bg-subtle transition-colors duration-150 cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="size-4 text-muted shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="text-xs text-faint shrink-0">{item.group}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
