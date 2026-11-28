// src/app/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ShieldCheck, FileCheck2, Users, Clock, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";

async function AuthRedirect() {
  await connection();
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }
  return null;
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 to-white">
      <Suspense fallback={null}>
        <AuthRedirect />
      </Suspense>

      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white text-sm">
              Z
            </span>
            <span>Zuschuss-App</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-700 hover:text-slate-900 px-3 py-2"
            >
              Anmelden
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Verein starten
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-4 py-16 w-full">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 mb-4">
            MSJ · BSJ · KJR München-Land
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Zuschuss-Teilnehmerlisten digital & rechtssicher verwalten.
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Touch-Unterschriften vor Ort, automatische Tagessatz- & Übernachtungsberechnung,
            Stadt-/Landkreis-Splitter und PDF/A-Export inklusive Audit-Protokoll.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Verein kostenlos registrieren
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Mit bestehendem Konto anmelden
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            icon={<ShieldCheck className="h-5 w-5 text-blue-600" />}
            title="SHA-256 Signatur"
            text="Keine speicherbaren PNGs — fälschungssichere Hash-Verkettung mit Server-Zeitstempel."
          />
          <FeatureCard
            icon={<Users className="h-5 w-5 text-blue-600" />}
            title="Stammdaten & 1:15"
            text="Fast-Search Autofill, U16-Einwilligung und automatischer Betreuungsschlüssel-Check."
          />
          <FeatureCard
            icon={<FileCheck2 className="h-5 w-5 text-blue-600" />}
            title="Stadt / Landkreis"
            text="Automatische PLZ-Erkennung trennt MSJ (München) und KJR (Landkreis) per Klick."
          />
          <FeatureCard
            icon={<Clock className="h-5 w-5 text-blue-600" />}
            title="6-Wochen-Radar"
            text="Automatische Fristenkontrolle nach Maßnahmenende inklusive Zuschuss-Summe."
          />
        </div>
      </main>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
        {icon}
      </div>
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </div>
  );
}
