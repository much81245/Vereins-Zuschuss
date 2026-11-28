// src/app/(auth)/login/page.tsx
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
      <div className="mb-6">
        <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
          MSJ · BSJ · KJR
        </span>
        <h1 className="text-2xl font-bold text-slate-900">Anmelden</h1>
        <p className="text-sm text-slate-500 mt-1">
          Digitale Zuschuss-Teilnehmerlisten für deinen Sportverein
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
