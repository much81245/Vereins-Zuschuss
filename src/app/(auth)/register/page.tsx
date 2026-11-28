// src/app/(auth)/register/page.tsx
import { RegisterTabs } from "@/components/auth/RegisterTabs";
import { panelClasses } from "@/components/ui/primitives";

export default function RegisterPage() {
  return (
    <div className={`${panelClasses} max-w-lg mx-auto p-6`}>
      <RegisterTabs />
    </div>
  );
}
