// src/app/(auth)/login/page.tsx
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  const demo = process.env.DEMO_MODE === "true";
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
      <div className="mb-6">
        <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
          MSJ · BSJ · KJR · Bayern
        </span>
        <h1 className="text-2xl font-bold text-slate-900">Anmelden</h1>
        <p className="text-sm text-slate-500 mt-1">
          Digitale Teilnehmerlisten, Unterschriften und Zuschussanträge für deinen Verein
        </p>
      </div>
      {demo && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">Demo-Zugänge (Passwort: demo1234)</p>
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
