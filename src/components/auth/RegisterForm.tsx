// src/components/auth/RegisterForm.tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Building2, AlertCircle } from "lucide-react";
import {
  registerClubAndAdmin,
  type AuthActionState,
} from "@/actions/auth.actions";
import { buttonClasses, inputClasses } from "@/components/ui/primitives";

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState<
    AuthActionState | undefined,
    FormData
  >(registerClubAndAdmin, undefined);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="flex items-center gap-2 rounded-md bg-danger/10 border border-danger/25 px-3 py-2 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-3">
        <p className="text-xs uppercase tracking-wide text-faint">
          Vereinsdaten
        </p>

        <div className="space-y-1">
          <label htmlFor="clubName" className="block text-sm font-medium text-fg">
            Vereinsname *
          </label>
          <input
            id="clubName"
            name="clubName"
            type="text"
            required
            placeholder="TSV Beispiel München e.V."
            className={inputClasses}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="clubStreet" className="block text-sm font-medium text-fg">
            Straße &amp; Hausnummer *
          </label>
          <input
            id="clubStreet"
            name="clubStreet"
            type="text"
            required
            placeholder="Sportparkstraße 12"
            className={inputClasses}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="clubZip" className="block text-sm font-medium text-fg">
              PLZ *
            </label>
            <input
              id="clubZip"
              name="clubZip"
              type="text"
              required
              maxLength={5}
              placeholder="80331"
              className={inputClasses}
            />
          </div>
          <div className="col-span-2 space-y-1">
            <label htmlFor="clubCity" className="block text-sm font-medium text-fg">
              Ort *
            </label>
            <input
              id="clubCity"
              name="clubCity"
              type="text"
              required
              placeholder="München"
              className={inputClasses}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="registrationNo" className="block text-sm font-medium text-fg">
            BLSV-Vereinsnummer (optional)
          </label>
          <input
            id="registrationNo"
            name="registrationNo"
            type="text"
            placeholder="z. B. 10245"
            className={inputClasses}
          />
        </div>
      </div>

      <hr className="border-border" />

      <div className="space-y-3">
        <p className="text-xs uppercase tracking-wide text-faint">
          Administrator-Zugang
        </p>

        <div className="space-y-1">
          <label htmlFor="adminName" className="block text-sm font-medium text-fg">
            Vor- und Nachname *
          </label>
          <input
            id="adminName"
            name="adminName"
            type="text"
            required
            placeholder="Max Mustermann"
            className={inputClasses}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="email" className="block text-sm font-medium text-fg">
            E-Mail-Adresse *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="jugendleitung@verein.de"
            className={inputClasses}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="block text-sm font-medium text-fg">
            Passwort (mind. 8 Zeichen) *
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="••••••••"
            className={inputClasses}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={buttonClasses("primary", "w-full")}
      >
        <Building2 className="size-4" strokeWidth={1.75} />
        {isPending ? "Verein wird angelegt…" : "Verein & Konto erstellen"}
      </button>

      <p className="text-sm text-muted pt-1">
        Bereits registriert?{" "}
        <Link
          href="/login"
          className="font-medium text-accent hover:text-accent-hover underline-offset-4 hover:underline"
        >
          Zum Login
        </Link>
      </p>
    </form>
  );
}
