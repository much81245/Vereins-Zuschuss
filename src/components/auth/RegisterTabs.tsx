// src/components/auth/RegisterTabs.tsx
"use client";

import { useState } from "react";
import { Building2, Dumbbell } from "lucide-react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { JoinClubForm } from "@/components/auth/JoinClubForm";
import { badgeClasses, cn } from "@/components/ui/primitives";

export function RegisterTabs() {
  const [mode, setMode] = useState<"club" | "trainer">("club");
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className={badgeClasses("accent")}>Profil erstellen</span>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Registrieren</h1>
        <p className="text-sm text-muted">Wähle deine Rolle im Verein.</p>
      </div>
      <div className="grid grid-cols-2 gap-2" role="tablist">
        {([
          ["club", "Vereins-Admin", "Neuen Verein anlegen", Building2],
          ["trainer", "Übungsleiter/in", "Verein per Code beitreten", Dumbbell],
        ] as const).map(([key, title, sub, Icon]) => {
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(key)}
              className={cn(
                "rounded-md border p-3 text-left cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
                active
                  ? "border-accent bg-accent-soft"
                  : "border-border bg-surface hover:bg-subtle"
              )}
            >
              <Icon
                className={cn("size-4", active ? "text-accent" : "text-muted")}
                strokeWidth={1.75}
              />
              <p className="mt-1.5 text-sm font-semibold text-fg">{title}</p>
              <p className="text-xs text-muted">{sub}</p>
            </button>
          );
        })}
      </div>
      {mode === "club" ? <RegisterForm /> : <JoinClubForm />}
    </div>
  );
}
