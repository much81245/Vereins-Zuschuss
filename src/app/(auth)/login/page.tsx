// src/app/(auth)/login/page.tsx
import { LoginForm } from "@/components/auth/LoginForm";
import { badgeClasses, panelClasses } from "@/components/ui/primitives";

export default function LoginPage() {
  const demo = process.env.DEMO_MODE === "true";
  return (
    <div className={`${panelClasses} p-6 space-y-6`}>
      <div className="space-y-1.5">
        <span className={badgeClasses("accent")}>
          MSJ · BSJ · KJR · Bayern
        </span>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Anmelden</h1>
        <p className="text-sm text-muted">
          Digitale Teilnehmerlisten, Unterschriften und Zuschussanträge für deinen Verein.
        </p>
      </div>
      {demo && (
        <div className="rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-fg space-y-1">
          <p className="font-semibold text-warning">Demo-Zugänge (Passwort: demo1234)</p>
          <p>
            Vereins-Admin: <code className="font-mono">admin@demo-verein.de</code>
          </p>
          <p>
            Übungsleiter: <code className="font-mono">trainer@demo-verein.de</code>
          </p>
        </div>
      )}
      <LoginForm />
    </div>
  );
}
