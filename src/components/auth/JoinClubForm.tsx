// src/components/auth/JoinClubForm.tsx
"use client";

import { useActionState } from "react";
import { AlertCircle, UserPlus } from "lucide-react";
import { joinClubAsTrainer, type AuthActionState } from "@/actions/auth.actions";
import { buttonClasses, inputClasses } from "@/components/ui/primitives";

export function JoinClubForm() {
  const [state, formAction, isPending] = useActionState<AuthActionState | undefined, FormData>(
    joinClubAsTrainer,
    undefined
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="flex items-center gap-2 rounded-md bg-danger/10 border border-danger/25 px-3 py-2 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{state.error}</span>
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="inviteCode" className="block text-sm font-medium text-fg">
          Einladungscode des Vereins *
        </label>
        <input
          id="inviteCode"
          name="inviteCode"
          required
          placeholder="ZV-ABC123"
          className={`${inputClasses} uppercase font-mono`}
        />
        <p className="text-xs text-muted">
          Den Code findet der Vereins-Admin unter „Verein“.
        </p>
      </div>
      <div className="space-y-1">
        <label htmlFor="joinName" className="block text-sm font-medium text-fg">
          Vor- und Nachname *
        </label>
        <input id="joinName" name="name" required className={inputClasses} />
      </div>
      <div className="space-y-1">
        <label htmlFor="joinEmail" className="block text-sm font-medium text-fg">
          E-Mail *
        </label>
        <input id="joinEmail" name="email" type="email" required className={inputClasses} />
      </div>
      <div className="space-y-1">
        <label htmlFor="joinPassword" className="block text-sm font-medium text-fg">
          Passwort (min. 8 Zeichen) *
        </label>
        <input
          id="joinPassword"
          name="password"
          type="password"
          minLength={8}
          required
          className={inputClasses}
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("primary", "w-full")}
      >
        <UserPlus className="size-4" strokeWidth={1.75} />
        {isPending ? "Wird angelegt…" : "Als Übungsleiter/in beitreten"}
      </button>
    </form>
  );
}
