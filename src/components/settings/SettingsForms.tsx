// src/components/settings/SettingsForms.tsx
"use client";

import { useActionState, useTransition } from "react";
import { RefreshCw, UserPlus, Copy } from "lucide-react";
import {
  createTeamMember,
  regenerateInviteCode,
  setUserActive,
  updateClub,
  updateProfile,
  type TeamActionState,
} from "@/actions/team.actions";
import { buttonClasses, inputClasses, selectClasses } from "@/components/ui/primitives";

function Msg({ state }: { state?: TeamActionState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <p className="text-xs text-danger bg-danger/10 border border-danger/25 rounded-md px-3 py-2">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p className="text-xs text-success bg-success/10 border border-success/25 rounded-md px-3 py-2">
        {state.message}
      </p>
    );
  }
  return null;
}

export function ClubForm({
  club,
}: {
  club: {
    name: string;
    street: string;
    zip: string;
    city: string;
    email: string;
    phone: string | null;
    registrationNo: string | null;
  };
}) {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(
    updateClub,
    undefined
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium text-fg sm:col-span-2 space-y-1 block">
        <span>Vereinsname</span>
        <input name="name" defaultValue={club.name} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg sm:col-span-2 space-y-1 block">
        <span>Straße &amp; Nr.</span>
        <input name="street" defaultValue={club.street} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>PLZ</span>
        <input name="zip" defaultValue={club.zip} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>Ort</span>
        <input name="city" defaultValue={club.city} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>E-Mail</span>
        <input name="email" defaultValue={club.email} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>Telefon</span>
        <input name="phone" defaultValue={club.phone ?? ""} className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg sm:col-span-2 space-y-1 block">
        <span>Vereinsnummer (BLSV/MSJ)</span>
        <input name="registrationNo" defaultValue={club.registrationNo ?? ""} className={inputClasses} />
      </label>
      <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
        <Msg state={state} />
        <button disabled={pending} className={buttonClasses("primary", "ml-auto")}>
          {pending ? "Speichert…" : "Speichern"}
        </button>
      </div>
    </form>
  );
}

export function InviteCodeBox({ code }: { code: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code
        className="h-8 inline-flex items-center rounded-md border border-border bg-subtle text-fg px-3 font-mono text-sm tracking-wider"
        data-testid="invite-code"
      >
        {code ?? "—"}
      </code>
      {code && (
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(code)}
          className={buttonClasses("secondary")}
        >
          <Copy className="size-4" strokeWidth={1.75} /> Kopieren
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await regenerateInviteCode();
          })
        }
        className={buttonClasses("ghost")}
      >
        <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} strokeWidth={1.75} />
        {code ? "Neu erzeugen" : "Code erzeugen"}
      </button>
    </div>
  );
}

export function NewMemberForm() {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(
    createTeamMember,
    undefined
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>Name</span>
        <input name="name" required className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>E-Mail</span>
        <input name="email" type="email" required className={inputClasses} />
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>Rolle</span>
        <select name="role" className={`${selectClasses} w-full`} defaultValue="TRAINER">
          <option value="TRAINER">Übungsleiter/in</option>
          <option value="CLUB_ADMIN">Vereins-Admin</option>
        </select>
      </label>
      <label className="text-sm font-medium text-fg space-y-1 block">
        <span>Startpasswort</span>
        <input name="password" type="text" minLength={8} required className={inputClasses} />
      </label>
      <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
        <Msg state={state} />
        <button disabled={pending} className={buttonClasses("secondary", "ml-auto")}>
          <UserPlus className="size-4" strokeWidth={1.75} /> Zugang anlegen
        </button>
      </div>
    </form>
  );
}

export function ToggleUserButton({ userId, active }: { userId: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setUserActive(userId, !active);
        })
      }
      className={buttonClasses("ghost", "text-xs")}
    >
      {active ? "Deaktivieren" : "Aktivieren"}
    </button>
  );
}

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(
    updateProfile,
    undefined
  );
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium text-fg space-y-1">
        <span>Name</span>
        <input name="name" defaultValue={name} className={inputClasses} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-fg space-y-1 block">
          <span>Aktuelles Passwort</span>
          <input name="currentPassword" type="password" className={inputClasses} />
        </label>
        <label className="text-sm font-medium text-fg space-y-1 block">
          <span>Neues Passwort</span>
          <input name="newPassword" type="password" className={inputClasses} />
        </label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Msg state={state} />
        <button disabled={pending} className={buttonClasses("primary", "ml-auto")}>
          {pending ? "Speichert…" : "Speichern"}
        </button>
      </div>
    </form>
  );
}
