// src/components/auth/RegisterTabs.tsx
"use client";

import { useState } from "react";
import { Building2, Dumbbell } from "lucide-react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { JoinClubForm } from "@/components/auth/JoinClubForm";

export function RegisterTabs() {
  const [mode, setMode] = useState<"club" | "trainer">("club");
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
          Profil erstellen
        </span>
        <h1 className="text-2xl font-bold text-slate-900">Registrieren</h1>
        <p className="text-sm text-slate-500 mt-1">Wähle deine Rolle im Verein.</p>
      </div>
      <div className="grid grid-cols-2 gap-2" role="tablist">
        {([
          ["club", "Vereins-Admin", "Neuen Verein anlegen", Building2],
          ["trainer", "Übungsleiter/in", "Verein per Code beitreten", Dumbbell],
        ] as const).map(([key, title, sub, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
              mode === key ? "border-blue-600 bg-blue-50 ring-2 ring-blue-600/20" : "border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Icon className={`h-5 w-5 ${mode === key ? "text-blue-600" : "text-slate-400"}`} />
            <p className="mt-1 text-sm font-semibold text-slate-900">{title}</p>
            <p className="text-xs text-slate-500">{sub}</p>
          </button>
        ))}
      </div>
      {mode === "club" ? <RegisterForm /> : <JoinClubForm />}
    </div>
  );
}
