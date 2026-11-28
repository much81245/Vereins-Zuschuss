// src/app/(dashboard)/settings/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Building2, KeyRound, Users, ScrollText } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import {
  ClubForm,
  InviteCodeBox,
  NewMemberForm,
  ToggleUserButton,
} from "@/components/settings/SettingsForms";
import { badgeClasses, cn, panelClasses } from "@/components/ui/primitives";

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
  SIGNATURE_LINK_SENT: "Unterschriften-Link gesendet",
  CONSENT_REMINDER_SENT: "Einwilligung angefordert",
};

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={`${panelClasses} p-6 space-y-4`}>
      <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
        {icon}
        {title}
      </h2>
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
    db.orm.public.User.where({ clubId })
      .select("id", "name", "email", "role", "isActive", "createdAt")
      .orderBy((u) => u.createdAt.asc())
      .all(),
    db.orm.public.AuditLog.where({ clubId })
      .orderBy((a) => a.createdAt.desc())
      .limit(25)
      .all(),
  ]);
  if (!club) return null;
  const userName = new Map(users.map((u) => [u.id, u.name]));

  return (
    <div className="grid gap-6 lg:grid-cols-2 items-start">
      <div className="space-y-6">
        <Card
          title="Vereinsdaten"
          icon={<Building2 className="size-4 text-muted" strokeWidth={1.75} />}
        >
          <ClubForm club={club} />
        </Card>
        <Card
          title="Einladungscode für Übungsleiter"
          icon={<KeyRound className="size-4 text-muted" strokeWidth={1.75} />}
        >
          <p className="text-sm text-muted">
            Übungsleiter/innen registrieren sich unter{" "}
            <strong className="font-semibold text-fg">/register → Übungsleiter/in</strong> mit
            diesem Code und landen automatisch in eurem Verein.
          </p>
          <InviteCodeBox code={club.inviteCode} />
        </Card>
      </div>

      <div className="space-y-6">
        <Card
          title="Team & Rollen"
          icon={<Users className="size-4 text-muted" strokeWidth={1.75} />}
        >
          <ul className="divide-y divide-border rounded-md border border-border overflow-hidden">
            {users.map((u) => (
              <li
                key={u.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-subtle transition-colors duration-150"
              >
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      u.isActive ? "text-fg" : "text-faint line-through"
                    )}
                  >
                    {u.name}
                  </p>
                  <p className="text-xs text-muted truncate">{u.email}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={badgeClasses(u.role === "TRAINER" ? "neutral" : "accent")}>
                    {ROLE_LABEL[u.role]}
                  </span>
                  {u.id !== session!.user.id && (
                    <ToggleUserButton userId={u.id} active={u.isActive} />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <details className="rounded-md border border-border p-4">
            <summary className="text-sm font-semibold text-fg cursor-pointer">
              Zugang direkt anlegen
            </summary>
            <div className="mt-4">
              <NewMemberForm />
            </div>
          </details>
        </Card>

        <Card
          title="DSGVO-Protokoll (letzte 25 Vorgänge)"
          icon={<ScrollText className="size-4 text-muted" strokeWidth={1.75} />}
        >
          {audit.length === 0 ? (
            <p className="text-sm text-muted">Noch keine protokollierten Vorgänge.</p>
          ) : (
            <ul className="text-xs divide-y divide-border">
              {audit.map((a) => (
                <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span className="text-fg">
                    <strong className="font-semibold">
                      {ACTION_LABEL[a.action] ?? a.action}
                    </strong>
                    {a.details ? ` – ${a.details}` : ""}
                  </span>
                  <span className="text-muted tabular-nums">
                    {a.userId ? userName.get(a.userId) ?? "—" : "System"} ·{" "}
                    {new Date(String(a.createdAt)).toLocaleString("de-DE")}
                  </span>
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
    <div className="space-y-8">
      <h1 className="text-xl font-semibold tracking-tight text-fg">Verein &amp; Team</h1>
      <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
