// src/actions/team.actions.ts
"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { generateInviteCode } from "@/lib/inviteCode";
import { writeAudit } from "@/lib/audit";

export interface TeamActionState {
  success?: boolean;
  error?: string;
  message?: string;
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.clubId) return null;
  if (session.user.role !== "CLUB_ADMIN" && session.user.role !== "SUPER_ADMIN") return null;
  return session;
}

const clubSchema = z.object({
  name: z.string().trim().min(2).max(150),
  street: z.string().trim().min(2).max(200),
  zip: z.string().regex(/^\d{5}$/, "PLZ muss 5-stellig sein"),
  city: z.string().trim().min(2).max(100),
  email: z.string().email("Ungültige E-Mail"),
  phone: z.string().max(40).optional(),
  registrationNo: z.string().max(40).optional(),
});

export async function updateClub(_prev: TeamActionState | undefined, formData: FormData): Promise<TeamActionState> {
  const session = await requireAdmin();
  if (!session) return { error: "Nur Vereins-Admins dürfen Vereinsdaten ändern." };
  const parsed = clubSchema.safeParse({
    name: formData.get("name"),
    street: formData.get("street"),
    zip: formData.get("zip"),
    city: formData.get("city"),
    email: formData.get("email"),
    phone: String(formData.get("phone") ?? "") || undefined,
    registrationNo: String(formData.get("registrationNo") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  await db.orm.public.Club.where({ id: session.user.clubId }).update({
    ...parsed.data,
    phone: parsed.data.phone ?? null,
    registrationNo: parsed.data.registrationNo ?? null,
  });
  revalidatePath("/settings");
  return { success: true, message: "Vereinsdaten gespeichert." };
}

export async function regenerateInviteCode(): Promise<TeamActionState> {
  const session = await requireAdmin();
  if (!session) return { error: "Keine Berechtigung." };
  await db.orm.public.Club.where({ id: session.user.clubId }).update({ inviteCode: generateInviteCode() });
  revalidatePath("/settings");
  return { success: true };
}

const memberSchema = z.object({
  name: z.string().trim().min(2, "Name erforderlich").max(100),
  email: z.string().email("Gültige E-Mail erforderlich"),
  role: z.enum(["TRAINER", "CLUB_ADMIN"]),
  password: z.string().min(8, "Startpasswort min. 8 Zeichen"),
});

export async function createTeamMember(_prev: TeamActionState | undefined, formData: FormData): Promise<TeamActionState> {
  const session = await requireAdmin();
  if (!session) return { error: "Keine Berechtigung." };
  const parsed = memberSchema.safeParse({
    name: formData.get("name"),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    role: formData.get("role"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  const exists = await db.orm.public.User.where({ email: parsed.data.email }).first();
  if (exists) return { error: "E-Mail-Adresse ist bereits vergeben." };
  await db.orm.public.User.create({
    name: parsed.data.name,
    email: parsed.data.email,
    role: parsed.data.role,
    passwordHash: await bcrypt.hash(parsed.data.password, 12),
    isActive: true,
    clubId: session.user.clubId,
  });
  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "USER_CREATED",
    entity: "User",
    details: `${parsed.data.email} (${parsed.data.role})`,
  });
  revalidatePath("/settings");
  return { success: true, message: `${parsed.data.name} wurde angelegt.` };
}

export async function setUserActive(userId: string, active: boolean): Promise<TeamActionState> {
  const session = await requireAdmin();
  if (!session) return { error: "Keine Berechtigung." };
  if (userId === session.user.id) return { error: "Du kannst dich nicht selbst deaktivieren." };
  await db.orm.public.User.where({ id: userId, clubId: session.user.clubId }).update({ isActive: active });
  revalidatePath("/settings");
  return { success: true };
}

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function updateProfile(_prev: TeamActionState | undefined, formData: FormData): Promise<TeamActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Nicht authentifiziert." };
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
  });
  if (!parsed.success) return { error: "Bitte gültigen Namen angeben." };
  const user = await db.orm.public.User.where({ id: session.user.id }).first();
  if (!user) return { error: "Benutzer nicht gefunden." };

  const update: { name: string; passwordHash?: string } = { name: parsed.data.name };
  if (parsed.data.newPassword) {
    if (parsed.data.newPassword.length < 8) return { error: "Neues Passwort: mindestens 8 Zeichen." };
    if (!(await bcrypt.compare(parsed.data.currentPassword ?? "", user.passwordHash))) {
      return { error: "Aktuelles Passwort ist falsch." };
    }
    update.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  }
  await db.orm.public.User.where({ id: user.id }).update(update);
  revalidatePath("/profile");
  return {
    success: true,
    message: update.passwordHash ? "Profil und Passwort aktualisiert." : "Profil aktualisiert (Name wird nach erneuter Anmeldung überall angezeigt).",
  };
}
