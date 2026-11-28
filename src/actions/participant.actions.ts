// src/actions/participant.actions.ts
"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { participantSchema } from "@/lib/validators/participantSchema";
import { detectMunicipalityType } from "@/lib/subsidy/municipalityDetector";

export interface ParticipantActionState {
  success?: boolean;
  error?: string;
}

function isUnder16(dateOfBirthStr: string): boolean {
  const dob = new Date(dateOfBirthStr);
  const now = new Date();
  const age =
    now.getFullYear() -
    dob.getFullYear() -
    (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  return age < 16;
}

function computeConsentHash(
  participantId: string,
  guardianName: string,
  consentDateIso: string
): string {
  return createHash("sha256")
    .update(`MSJ-CONSENT-V1|${participantId}|${guardianName}|${consentDateIso}`)
    .digest("hex");
}

export async function createParticipant(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const raw = {
    firstName: String(formData.get("firstName") ?? "").trim(),
    lastName: String(formData.get("lastName") ?? "").trim(),
    dateOfBirth: String(formData.get("dateOfBirth") ?? "").trim(),
    street: String(formData.get("street") ?? "").trim(),
    zip: String(formData.get("zip") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    email: String(formData.get("email") ?? "").trim() || undefined,
  };

  const parsed = participantSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  }

  const data = parsed.data;
  const guardianName = String(formData.get("guardianName") ?? "").trim();
  const consentGranted = formData.get("consentGranted") === "on";

  const municipalityType = detectMunicipalityType(data.zip);
  const fullNameSearch = `${data.firstName} ${data.lastName}`.toLowerCase();
  const u16 = isUnder16(data.dateOfBirth);

  try {
    await db.transaction(async (tx) => {
      const participant = await tx.orm.public.Participant.create({
        firstName: data.firstName,
        lastName: data.lastName,
        fullNameSearch,
        dateOfBirth: data.dateOfBirth,
        street: data.street,
        zip: data.zip,
        city: data.city,
        municipalityType,
        phone: data.phone ?? null,
        email: data.email || null,
        clubId: session.user.clubId,
      });

      if (u16 || (consentGranted && guardianName)) {
        const now = new Date();
        const isGranted = consentGranted && guardianName.length >= 2;
        await tx.orm.public.ParticipantConsent.create({
          participantId: participant.id,
          status: isGranted ? "GRANTED" : "PENDING",
          guardianName: guardianName || null,
          consentDate: isGranted ? now : null,
          consentHash: isGranted
            ? computeConsentHash(participant.id, guardianName, now.toISOString())
            : null,
        });
      }
    });

    revalidatePath("/participants");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err) {
    console.error("[createParticipant] Fehler:", err);
    return { error: "Fehler beim Speichern des Teilnehmers." };
  }
}

export async function grantGuardianConsent(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const participantId = String(formData.get("participantId") ?? "");
  const guardianName = String(formData.get("guardianName") ?? "").trim();

  if (!participantId || guardianName.length < 2) {
    return { error: "Bitte den vollständigen Namen des Erziehungsberechtigten angeben." };
  }

  const participant = await db.orm.public.Participant
    .where({ id: participantId, clubId: session.user.clubId })
    .include("consent", (c) => c.select("id"))
    .first();

  if (!participant) {
    return { error: "Teilnehmer nicht gefunden." };
  }

  const now = new Date();
  const consentHash = computeConsentHash(
    participantId,
    guardianName,
    now.toISOString()
  );

  try {
    if (participant.consent) {
      await db.orm.public.ParticipantConsent
        .where({ participantId })
        .update({
          status: "GRANTED",
          guardianName,
          consentDate: now,
          consentHash,
          revokedAt: null,
        });
    } else {
      await db.orm.public.ParticipantConsent.create({
        participantId,
        status: "GRANTED",
        guardianName,
        consentDate: now,
        consentHash,
      });
    }

    revalidatePath(`/participants/${participantId}`);
    revalidatePath("/participants");
    return { success: true };
  } catch (err) {
    console.error("[grantGuardianConsent] Fehler:", err);
    return { error: "Einwilligung konnte nicht gespeichert werden." };
  }
}

const licenseSchema = z.object({
  participantId: z.string().cuid(),
  type: z.enum([
    "JULEICA",
    "TRAINER_B",
    "TRAINER_C",
    "UEBUNGSLEITER_C",
    "FIRST_AID",
  ]),
  licenseNumber: z.string().max(50).optional(),
  issuedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function addParticipantLicense(
  _prevState: ParticipantActionState | undefined,
  formData: FormData
): Promise<ParticipantActionState> {
  const session = await auth();
  if (!session?.user?.clubId) {
    return { error: "Nicht authentifiziert." };
  }

  const raw = {
    participantId: String(formData.get("participantId") ?? ""),
    type: String(formData.get("type") ?? ""),
    licenseNumber: String(formData.get("licenseNumber") ?? "").trim() || undefined,
    issuedAt: String(formData.get("issuedAt") ?? ""),
    expiresAt: String(formData.get("expiresAt") ?? "").trim(),
  };

  const parsed = licenseSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ungültige Lizenzdaten." };
  }

  const data = parsed.data;
  const participant = await db.orm.public.Participant
    .where({ id: data.participantId, clubId: session.user.clubId })
    .first();

  if (!participant) {
    return { error: "Person nicht gefunden." };
  }

  try {
    await db.orm.public.License.create({
      participantId: data.participantId,
      type: data.type,
      licenseNumber: data.licenseNumber ?? null,
      issuedAt: data.issuedAt,
      expiresAt: data.expiresAt || null,
      isActive: true,
    });

    revalidatePath(`/participants/${data.participantId}`);
    revalidatePath("/participants");
    return { success: true };
  } catch (err) {
    console.error("[addParticipantLicense] Fehler:", err);
    return { error: "Lizenz konnte nicht gespeichert werden." };
  }
}
