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

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none";

function Msg({ state }: { state?: TeamActionState }) {
  if (!state) return null;
  if (state.error) return <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{state.error}</p>;
  if (state.message) return <p className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-xl px-3 py-2">{state.message}</p>;
  return null;
}

export function ClubForm({ club }: { club: { name: string; street: string; zip: string; city: string; email: string; phone: string | null; registrationNo: string | null } }) {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(updateClub, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm text-slate-700 sm:col-span-2">Vereinsname<input name="name" defaultValue={club.name} className={inputCls} /></label>
      <label className="text-sm text-slate-700 sm:col-span-2">Straße & Nr.<input name="street" defaultValue={club.street} className={inputCls} /></label>
      <label className="text-sm text-slate-700">PLZ<input name="zip" defaultValue={club.zip} className={inputCls} /></label>
      <label className="text-sm text-slate-700">Ort<input name="city" defaultValue={club.city} className={inputCls} /></label>
      <label className="text-sm text-slate-700">E-Mail<input name="email" defaultValue={club.email} className={inputCls} /></label>
      <label className="text-sm text-slate-700">Telefon<input name="phone" defaultValue={club.phone ?? ""} className={inputCls} /></label>
      <label className="text-sm text-slate-700 sm:col-span-2">Vereinsnummer (BLSV/MSJ)<input name="registrationNo" defaultValue={club.registrationNo ?? ""} className={inputCls} /></label>
      <div className="sm:col-span-2 flex items-center justify-between gap-3">
        <Msg state={state} />
        <button disabled={pending} className="ml-auto rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer">Speichern</button>
      </div>
    </form>
  );
}

export function InviteCodeBox({ code }: { code: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <code className="rounded-xl bg-slate-900 text-white px-4 py-2 font-mono text-lg tracking-wider" data-testid="invite-code">{code ?? "—"}</code>
      {code && (
        <button type="button" onClick={() => navigator.clipboard.writeText(code)} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
          <Copy className="h-4 w-4" /> Kopieren
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => start(async () => { await regenerateInviteCode(); })} className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 cursor-pointer disabled:opacity-50">
        <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} /> {code ? "Neu erzeugen" : "Code erzeugen"}
      </button>
    </div>
  );
}

export function NewMemberForm() {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(createTeamMember, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm text-slate-700">Name<input name="name" required className={inputCls} /></label>
      <label className="text-sm text-slate-700">E-Mail<input name="email" type="email" required className={inputCls} /></label>
      <label className="text-sm text-slate-700">Rolle
        <select name="role" className={inputCls} defaultValue="TRAINER">
          <option value="TRAINER">Übungsleiter/in</option>
          <option value="CLUB_ADMIN">Vereins-Admin</option>
        </select>
      </label>
      <label className="text-sm text-slate-700">Startpasswort<input name="password" type="text" minLength={8} required className={inputCls} /></label>
      <div className="sm:col-span-2 flex items-center justify-between gap-3">
        <Msg state={state} />
        <button disabled={pending} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
          <UserPlus className="h-4 w-4" /> Zugang anlegen
        </button>
      </div>
    </form>
  );
}

export function ToggleUserButton({ userId, active }: { userId: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { await setUserActive(userId, !active); })} className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-50">
      {active ? "Deaktivieren" : "Aktivieren"}
    </button>
  );
}

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<TeamActionState | undefined, FormData>(updateProfile, undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm text-slate-700">Name<input name="name" defaultValue={name} className={inputCls} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-700">Aktuelles Passwort<input name="currentPassword" type="password" className={inputCls} /></label>
        <label className="text-sm text-slate-700">Neues Passwort<input name="newPassword" type="password" className={inputCls} /></label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Msg state={state} />
        <button disabled={pending} className="ml-auto rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer">Speichern</button>
      </div>
    </form>
  );
}
