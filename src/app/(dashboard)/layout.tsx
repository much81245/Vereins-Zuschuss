// src/app/(dashboard)/layout.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DashboardNav } from "@/components/layout/DashboardNav";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <DashboardNav
      userName={session.user.name ?? "Benutzer"}
      clubName={session.user.clubName}
      role={session.user.role}
    >
      {children}
    </DashboardNav>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-bg px-6">
          <div className="w-full max-w-screen-2xl space-y-4">
            <div className="h-8 w-48 rounded-md bg-subtle animate-pulse" />
            <div className="h-32 w-full rounded-lg bg-subtle animate-pulse" />
          </div>
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
