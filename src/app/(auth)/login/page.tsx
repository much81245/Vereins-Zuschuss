// src/app/(auth)/login/page.tsx
import { ShieldCheck, FileCheck2, Clock } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { panelClasses } from "@/components/ui/primitives";

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Rechtssichere Signaturkette",
    text: "Touch-Unterschriften mit SHA-256-Hash, Server-Zeitstempel und verschlüsselter Ablage.",
  },
  {
    icon: FileCheck2,
    title: "Geprüfte Förderanträge",
    text: "Automatischer Antrags-Check für MSJ, BSJ und KJR inklusive offiziellem PDF-Export.",
  },
  {
    icon: Clock,
    title: "Fristen im Blick",
    text: "Teilnehmerzahlen, Betreuungsschlüssel 1:15 und gesicherter Zuschuss pro Maßnahme.",
  },
] as const;

export default function LoginPage() {
  const demo = process.env.DEMO_MODE === "true";

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-5 space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wide text-faint">
            MSJ · BSJ · KJR Bayern
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Zuschussanträge ohne Papierchaos.
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            Mit Fördy erfasst du Teilnehmende digital, sammelst Unterschriften vor Ort
            und reichst geprüfte Anträge direkt beim Förderträger ein.
          </p>
        </div>

        <div className="border-t border-border pt-4 space-y-4">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <Icon className="size-4 text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-fg">{item.title}</p>
                  <p className="text-xs text-muted leading-relaxed">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className={`${panelClasses} p-6 space-y-6`}>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-fg">Anmelden</h2>
            <p className="text-sm text-muted">
              Melde dich mit deinem Vereins- oder Übungsleiter-Konto an.
            </p>
          </div>
          <LoginForm demo={demo} />
        </div>
      </div>
    </div>
  );
}
