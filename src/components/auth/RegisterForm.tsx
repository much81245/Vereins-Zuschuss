// src/components/auth/RegisterForm.tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Building2, AlertCircle } from "lucide-react";
import {
  registerClubAndAdmin,
  type AuthActionState,
} from "@/actions/auth.actions";

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState<
    AuthActionState | undefined,
    FormData
  >(registerClubAndAdmin, undefined);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Vereinsdaten
        </p>

        <div>
          <label
            htmlFor="clubName"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Vereinsname *
          </label>
          <input
            id="clubName"
            name="clubName"
            type="text"
            required
            placeholder="TSV Beispiel München e.V."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="clubStreet"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Straße & Hausnummer *
          </label>
          <input
            id="clubStreet"
            name="clubStreet"
            type="text"
            required
            placeholder="Sportparkstraße 12"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="clubZip"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              PLZ *
            </label>
            <input
              id="clubZip"
              name="clubZip"
              type="text"
              required
              maxLength={5}
              placeholder="80331"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="col-span-2">
            <label
              htmlFor="clubCity"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Ort *
            </label>
            <input
              id="clubCity"
              name="clubCity"
              type="text"
              required
              placeholder="München"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="registrationNo"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            BLSV-Vereinsnummer (optional)
          </label>
          <input
            id="registrationNo"
            name="registrationNo"
            type="text"
            placeholder="z. B. 10245"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <hr className="border-slate-200" />

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Administrator-Zugang
        </p>

        <div>
          <label
            htmlFor="adminName"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Vor- und Nachname *
          </label>
          <input
            id="adminName"
            name="adminName"
            type="text"
            required
            placeholder="Max Mustermann"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            E-Mail-Adresse *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="jugendleitung@verein.de"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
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
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:bg-blue-800 transition-colors disabled:opacity-50 cursor-pointer"
      >
        <Building2 className="h-4 w-4" />
        {isPending ? "Verein wird angelegt…" : "Verein & Konto erstellen"}
      </button>

      <p className="text-center text-sm text-slate-600 pt-1">
        Bereits registriert?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700"
        >
          Zum Login
        </Link>
      </p>
    </form>
  );
}
