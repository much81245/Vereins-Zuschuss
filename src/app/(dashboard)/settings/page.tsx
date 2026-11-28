// src/app/(dashboard)/settings/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Building2, KeyRound, Users, ScrollText } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ClubForm, InviteCodeBox, NewMemberForm, ToggleUserButton } from "@/components/settings/SettingsForms";

const ROLE_LABEL: Record<string, string> = {
  CLUB_ADMIN: "Vereins-Admin",
  TRAINER: "Übungsleiter/in",
  SUPER_ADMIN: "Plattform-Admin",
};

const ACTION_LABEL: Record<string, string> = {
  PARTICIPANT_IMPORT: "Import",
  PDF_EXPORT: "PDF-Export",
  APPLICATION_SUBMITTED: "Antrag eingereicht",
  USER_CREATED: "Zugang angelegt",
  DATA_EXPORT: "Datenauskunft (Art. 15)",
  PARTICIPANT_DELETED: "Löschung (Art. 17)",
  PARTICIPANT_ANONYMIZED: "Anonymisierung (Art. 17)",
  GUIDELINES_CHECKED: "Richtlinien geprüft",
};

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <h2 className="font-semibold text-slate-900 flex items-center gap-2">{icon}{title}</h2>
      {children}
    </section>
  );
}

async function SettingsContent() {
  const session = await auth();
  if (session?.user.role === "TRAINER") redirect("/dashboard");
  const clubId = session!.user.clubId;
  const [club, users, audit] = await Promise.all([
    db.orm.public.Club.where({ id: clubId }).first(),
    db.orm.public.User.where({ clubId }).select("id", "name", "email", "role", "isActive", "createdAt").orderBy((u) => u.createdAt.asc()).all(),
    db.orm.public.AuditLog.where({ clubId }).orderBy((a) => a.createdAt.desc()).limit(25).all(),
  ]);
  if (!club) return null;
  const userName = new Map(users.map((u) => [u.id, u.name]));

  return (
    <div className="grid gap-6 lg:grid-cols-2 items-start">
      <div className="space-y-6">
        <Card title="Vereinsdaten" icon={<Building2 className="h-5 w-5 text-blue-600" />}>
          <ClubForm club={club} />
        </Card>
        <Card title="Einladungscode für Übungsleiter" icon={<KeyRound className="h-5 w-5 text-blue-600" />}>
          <p className="text-sm text-slate-500">
            Übungsleiter/innen registrieren sich unter <strong>/register → Übungsleiter/in</strong> mit diesem
            Code und landen automatisch in eurem Verein.
          </p>
          <InviteCodeBox code={club.inviteCode} />
        </Card>
      </div>
      <div className="space-y-6">
        <Card title="Team & Rollen" icon={<Users className="h-5 w-5 text-blue-600" />}>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${u.isActive ? "text-slate-900" : "text-slate-400 line-through"}`}>{u.name}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${u.role === "TRAINER" ? "bg-slate-100 text-slate-700" : "bg-blue-50 text-blue-700"}`}>{ROLE_LABEL[u.role]}</span>
                  {u.id !== session!.user.id && <ToggleUserButton userId={u.id} active={u.isActive} />}
                </div>
              </li>
            ))}
          </ul>
          <details className="rounded-xl border border-slate-200 p-4">
            <summary className="text-sm font-semibold text-slate-800 cursor-pointer">Zugang direkt anlegen</summary>
            <div className="mt-4"><NewMemberForm /></div>
          </details>
        </Card>
        <Card title="DSGVO-Protokoll (letzte 25 Vorgänge)" icon={<ScrollText className="h-5 w-5 text-blue-600" />}>
          {audit.length === 0 ? (
            <p className="text-sm text-slate-500">Noch keine protokollierten Vorgänge.</p>
          ) : (
            <ul className="text-xs divide-y divide-slate-100">
              {audit.map((a) => (
                <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span className="text-slate-800"><strong>{ACTION_LABEL[a.action] ?? a.action}</strong>{a.details ? ` – ${a.details}` : ""}</span>
                  <span className="text-slate-500">{a.userId ? userName.get(a.userId) ?? "—" : "System"} · {new Date(String(a.createdAt)).toLocaleString("de-DE")}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verein & Team</h1>
        <p className="text-sm text-slate-500 mt-1">Vereinsdaten, Rollen und Zugänge verwalten.</p>
      </div>
      <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
