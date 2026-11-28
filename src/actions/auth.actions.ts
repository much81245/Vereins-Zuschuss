// src/actions/auth.actions.ts
"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { generateInviteCode } from "@/lib/inviteCode";

const registerSchema = z.object({
  clubName: z.string().min(2, "Vereinsname erforderlich").max(150),
  clubStreet: z.string().min(2, "Straße erforderlich").max(200),
  clubZip: z.string().regex(/^\d{5}$/, "Bitte 5-stellige PLZ eingeben"),
  clubCity: z.string().min(2, "Ort erforderlich").max(100),
  registrationNo: z.string().max(40).optional(),
  adminName: z.string().min(2, "Name erforderlich").max(100),
  email: z.string().email("Gültige E-Mail-Adresse erforderlich"),
  password: z.string().min(8, "Passwort muss mindestens 8 Zeichen haben"),
});

export interface AuthActionState {
  error?: string;
}

export async function loginAction(
  _prevState: AuthActionState | undefined,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Bitte E-Mail und Passwort eingeben." };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/dashboard",
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { error: "E-Mail oder Passwort ist falsch." };
      }
      return { error: "Anmeldung fehlgeschlagen. Bitte erneut versuchen." };
    }
    // NEXT_REDIRECT weiterwerfen
    throw error;
  }
}

export async function registerClubAndAdmin(
  _prevState: AuthActionState | undefined,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    clubName: String(formData.get("clubName") ?? "").trim(),
    clubStreet: String(formData.get("clubStreet") ?? "").trim(),
    clubZip: String(formData.get("clubZip") ?? "").trim(),
    clubCity: String(formData.get("clubCity") ?? "").trim(),
    registrationNo: String(formData.get("registrationNo") ?? "").trim() || undefined,
    adminName: String(formData.get("adminName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const data = parsed.data;

  const existingUser = await db.orm.public.User.where({ email: data.email }).first();
  if (existingUser) {
    return { error: "Diese E-Mail-Adresse ist bereits registriert." };
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  try {
    await db.transaction(async (tx) => {
      const club = await tx.orm.public.Club.create({
        name: data.clubName,
        street: data.clubStreet,
        zip: data.clubZip,
        city: data.clubCity,
        email: data.email,
        registrationNo: data.registrationNo ?? null,
        inviteCode: generateInviteCode(),
      });

      await tx.orm.public.User.create({
        email: data.email,
        name: data.adminName,
        passwordHash,
        role: "CLUB_ADMIN",
        isActive: true,
        clubId: club.id,
      });
    });
  } catch (err) {
    console.error("[registerClubAndAdmin] Fehler:", err);
    return { error: "Registrierung fehlgeschlagen (evtl. BLSV-Nummer schon vergeben)." };
  }

  try {
    await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirectTo: "/dashboard",
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Konto erstellt, aber automatische Anmeldung fehlgeschlagen." };
    }
    throw error;
  }
}

const joinSchema = z.object({
  inviteCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,16}$/, "Ungültiger Einladungscode"),
  name: z.string().trim().min(2, "Name erforderlich").max(100),
  email: z.string().email("Gültige E-Mail-Adresse erforderlich"),
  password: z.string().min(8, "Passwort muss mindestens 8 Zeichen haben"),
});

/** Übungsleiter/in tritt einem bestehenden Verein per Einladungscode bei */
export async function joinClubAsTrainer(
  _prevState: AuthActionState | undefined,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = joinSchema.safeParse({
    inviteCode: String(formData.get("inviteCode") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }
  const data = parsed.data;

  const club = await db.orm.public.Club.where({ inviteCode: data.inviteCode }).first();
  if (!club) return { error: "Einladungscode nicht gefunden. Bitte beim Vereins-Admin nachfragen." };

  const existingUser = await db.orm.public.User.where({ email: data.email }).first();
  if (existingUser) return { error: "Diese E-Mail-Adresse ist bereits registriert." };

  await db.orm.public.User.create({
    email: data.email,
    name: data.name,
    passwordHash: await bcrypt.hash(data.password, 12),
    role: "TRAINER",
    isActive: true,
    clubId: club.id,
  });

  try {
    await signIn("credentials", { email: data.email, password: data.password, redirectTo: "/dashboard" });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Konto erstellt, aber automatische Anmeldung fehlgeschlagen." };
    }
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
