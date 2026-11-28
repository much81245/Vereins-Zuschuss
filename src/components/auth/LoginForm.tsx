// src/components/auth/LoginForm.tsx
"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { LogIn, AlertCircle, Eye, EyeOff } from "lucide-react";
import { loginAction, type AuthActionState } from "@/actions/auth.actions";
import { buttonClasses, inputClasses } from "@/components/ui/primitives";

const DEMO_ACCOUNTS = [
  { label: "Vereins-Admin", email: "admin@demo-verein.de" },
  { label: "Übungsleiter/in", email: "trainer@demo-verein.de" },
] as const;

export function LoginForm({ demo = false }: { demo?: boolean }) {
  const [state, formAction, isPending] = useActionState<
    AuthActionState | undefined,
    FormData
  >(loginAction, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("demo1234");
  }

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md bg-danger/10 border border-danger/25 px-3 py-2 text-sm text-danger"
        >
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
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vorstand@sportverein.de"
          className={inputClasses}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="block text-sm font-medium text-fg">
          Passwort
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Passwort eingeben"
            className={`${inputClasses} pr-9`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"}
            className="absolute right-0 top-0 h-8 w-8 inline-flex items-center justify-center rounded-r-md text-muted hover:text-fg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="size-4" strokeWidth={1.75} />
            ) : (
              <Eye className="size-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("primary", "w-full")}
      >
        <LogIn className="size-4" strokeWidth={1.75} />
        {isPending ? "Anmeldung läuft…" : "Anmelden"}
      </button>

      {demo && (
        <div className="rounded-md border border-border bg-subtle p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-fg">Demo-Zugänge</span>
            <span className="text-muted">
              Passwort: <code className="font-mono text-fg">demo1234</code>
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                className={buttonClasses("secondary", "w-full justify-between px-2.5 text-xs")}
              >
                <span className="font-medium text-fg">{acc.label}</span>
                <span className="font-mono text-muted truncate">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-border pt-4 flex items-center justify-between gap-2 text-sm text-muted">
        <span>Noch kein Vereins-Konto?</span>
        <Link
          href="/register"
          className="font-medium text-accent hover:text-accent-hover underline-offset-4 hover:underline transition-colors duration-150"
        >
          Verein registrieren
        </Link>
      </div>
    </form>
  );
}
