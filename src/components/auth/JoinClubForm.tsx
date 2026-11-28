// src/components/auth/JoinClubForm.tsx
"use client";

import { useActionState } from "react";
import { AlertCircle, UserPlus } from "lucide-react";
import { joinClubAsTrainer, type AuthActionState } from "@/actions/auth.actions";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

export function JoinClubForm() {
  const [state, formAction, isPending] = useActionState<AuthActionState | undefined, FormData>(
    joinClubAsTrainer,
    undefined
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      <div>
        <label htmlFor="inviteCode" className="block text-sm font-medium text-slate-700 mb-1">
          Einladungscode des Vereins *
        </label>
        <input id="inviteCode" name="inviteCode" required placeholder="ZV-ABC123" className={`${inputCls} uppercase font-mono`} />
        <p className="text-xs text-slate-500 mt-1">Den Code findet der Vereins-Admin unter „Verein“.</p>
      </div>
      <div>
        <label htmlFor="joinName" className="block text-sm font-medium text-slate-700 mb-1">
          Vor- und Nachname *
        </label>
        <input id="joinName" name="name" required className={inputCls} />
      </div>
      <div>
        <label htmlFor="joinEmail" className="block text-sm font-medium text-slate-700 mb-1">
          E-Mail *
        </label>
        <input id="joinEmail" name="email" type="email" required className={inputCls} />
      </div>
      <div>
        <label htmlFor="joinPassword" className="block text-sm font-medium text-slate-700 mb-1">
          Passwort (min. 8 Zeichen) *
        </label>
        <input id="joinPassword" name="password" type="password" minLength={8} required className={inputCls} />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
      >
        <UserPlus className="h-4 w-4" />
        {isPending ? "Wird angelegt…" : "Als Übungsleiter/in beitreten"}
      </button>
    </form>
  );
}
