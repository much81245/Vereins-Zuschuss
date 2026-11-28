// src/app/(dashboard)/profile/page.tsx
import { Suspense } from "react";
import { UserCircle2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ProfileForm } from "@/components/settings/SettingsForms";

async function ProfileContent() {
  const session = await auth();
  const user = await db.orm.public.User.where({ id: session!.user.id }).select("name", "email", "role", "createdAt").first();
  if (!user) return null;
  const managed = await db.orm.public.Event.where({ managerId: session!.user.id }).select("id").all();
  return (
    <div className="grid gap-6 lg:grid-cols-3 items-start">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center space-y-2">
        <UserCircle2 className="h-16 w-16 text-blue-600 mx-auto" />
        <p className="font-semibold text-slate-900">{user.name}</p>
        <p className="text-sm text-slate-500">{user.email}</p>
        <span className="inline-block rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          {user.role === "TRAINER" ? "Übungsleiter/in" : "Vereins-Admin"}
        </span>
        <p className="text-xs text-slate-500">{session!.user.clubName} · {managed.length} geleitete Maßnahme(n)</p>
      </div>
      <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900 mb-4">Profil bearbeiten</h2>
        <ProfileForm name={user.name} />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Mein Profil</h1>
      <Suspense fallback={<div className="h-48 rounded-2xl bg-slate-200 animate-pulse" />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
