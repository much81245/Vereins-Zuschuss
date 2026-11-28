// src/app/(auth)/register/page.tsx
import { RegisterTabs } from "@/components/auth/RegisterTabs";

export default function RegisterPage() {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 my-8">
      <RegisterTabs />
    </div>
  );
}
