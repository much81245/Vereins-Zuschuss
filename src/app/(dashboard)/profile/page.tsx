// src/app/(dashboard)/profile/page.tsx
import { Suspense } from "react";
import { UserCircle2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ProfileForm } from "@/components/settings/SettingsForms";
import { badgeClasses, panelClasses } from "@/components/ui/primitives";

async function ProfileContent() {
  const session = await auth();
  const user = await db.orm.public.User.where({ id: session!.user.id })
    .select("name", "email", "role", "createdAt")
    .first();
  if (!user) return null;
  const managed = await db.orm.public.Event.where({ managerId: session!.user.id })
    .select("id")
    .all();

  return (
    <div className="grid gap-6 lg:grid-cols-3 items-start">
      <div className={`${panelClasses} p-6 space-y-3`}>
        <div className="flex items-center gap-3">
          <UserCircle2 className="size-8 text-muted shrink-0" strokeWidth={1.75} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-fg truncate">{user.name}</p>
            <p className="text-xs text-muted truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className={badgeClasses("accent")}>
            {user.role === "TRAINER" ? "Übungsleiter/in" : "Vereins-Admin"}
          </span>
          <span className="text-xs text-muted tabular-nums">
            {session!.user.clubName} · {managed.length} geleitete Maßnahme(n)
          </span>
        </div>
      </div>

      <div className={`lg:col-span-2 ${panelClasses} p-6 space-y-4`}>
        <h2 className="text-sm font-semibold text-fg">Profil bearbeiten</h2>
        <ProfileForm name={user.name} />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <div className="space-y-8">
      <h1 className="text-xl font-semibold tracking-tight text-fg">Mein Profil</h1>
      <Suspense fallback={<div className="h-48 rounded-lg bg-subtle animate-pulse" />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
