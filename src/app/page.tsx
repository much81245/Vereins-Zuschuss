// src/app/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ShieldCheck, FileCheck2, Users, Clock, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { badgeClasses, buttonClasses, panelClasses } from "@/components/ui/primitives";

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
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      <Suspense fallback={null}>
        <AuthRedirect />
      </Suspense>

      <header className="h-14 border-b border-border bg-bg">
        <div className="max-w-screen-2xl mx-auto px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-semibold text-sm text-fg">
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-accent text-accent-fg text-xs font-semibold">
              Z
            </span>
            <span>Zuschuss-App</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className={buttonClasses("ghost")}>
              Anmelden
            </Link>
            <Link href="/register" className={buttonClasses("secondary")}>
              Verein starten
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-screen-2xl mx-auto px-6 lg:px-8 py-12 w-full space-y-12">
        <div className="max-w-2xl space-y-4">
          <span className={badgeClasses("accent")}>
            MSJ · BSJ · KJR München-Land
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-fg">
            Zuschuss-Teilnehmerlisten digital und rechtssicher verwalten.
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            Touch-Unterschriften vor Ort, automatische Tagessatz- und Übernachtungsberechnung,
            Stadt-/Landkreis-Splitter und PDF/A-Export inklusive Audit-Protokoll.
          </p>

          <div className="pt-2 flex flex-wrap gap-2">
            <Link href="/register" className={buttonClasses("primary")}>
              Verein registrieren
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
            <Link href="/login" className={buttonClasses("secondary")}>
              Mit bestehendem Konto anmelden
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard
            icon={<ShieldCheck className="size-4 text-muted" strokeWidth={1.75} />}
            title="SHA-256 Signatur"
            text="Fälschungssichere Hash-Verkettung mit Server-Zeitstempel und verschlüsselter Ablage."
          />
          <FeatureCard
            icon={<Users className="size-4 text-muted" strokeWidth={1.75} />}
            title="Stammdaten & 1:15"
            text="Schnellsuche, U16-Einwilligung und automatischer Betreuungsschlüssel-Check."
          />
          <FeatureCard
            icon={<FileCheck2 className="size-4 text-muted" strokeWidth={1.75} />}
            title="Stadt / Landkreis"
            text="Automatische PLZ-Erkennung trennt MSJ (München) und KJR (Landkreis)."
          />
          <FeatureCard
            icon={<Clock className="size-4 text-muted" strokeWidth={1.75} />}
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
    <div className={`${panelClasses} p-4 space-y-2`}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
      </div>
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}
