// src/app/(auth)/register/page.tsx
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 my-8">
      <div className="mb-6">
        <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
          Neu starten
        </span>
        <h1 className="text-2xl font-bold text-slate-900">Verein registrieren</h1>
        <p className="text-sm text-slate-500 mt-1">
          Erstelle euren Vereinsbereich und den ersten Admin-Zugang.
        </p>
      </div>
      <RegisterForm />
    </div>
  );
}
