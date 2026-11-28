// src/components/auth/LoginForm.tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LogIn, AlertCircle } from "lucide-react";
import { loginAction, type AuthActionState } from "@/actions/auth.actions";
import { buttonClasses, inputClasses } from "@/components/ui/primitives";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState<
    AuthActionState | undefined,
    FormData
  >(loginAction, undefined);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="flex items-center gap-2 rounded-md bg-danger/10 border border-danger/25 px-3 py-2 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="email" className="block text-sm font-medium text-fg">
          E-Mail-Adresse
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="vorstand@sportverein.de"
          className={inputClasses}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="block text-sm font-medium text-fg">
          Passwort
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className={inputClasses}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("primary", "w-full")}
      >
        <LogIn className="size-4" strokeWidth={1.75} />
        {isPending ? "Anmeldung läuft…" : "Anmelden"}
      </button>

      <p className="text-sm text-muted pt-1">
        Noch kein Vereins-Konto?{" "}
        <Link
          href="/register"
          className="font-medium text-accent hover:text-accent-hover underline-offset-4 hover:underline"
        >
          Verein registrieren
        </Link>
      </p>
    </form>
  );
}
