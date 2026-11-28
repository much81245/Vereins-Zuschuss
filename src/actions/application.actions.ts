// src/actions/application.actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { loadEventBundle, formatDateDe } from "@/lib/events/eventData";
import { encryptField, isValidSignaturePng, sha256Hex } from "@/lib/crypto/fieldEncryption";
import { buildEventPdf } from "@/lib/pdf/buildEventPdf";
import { sendApplicationMail } from "@/lib/mail";
import { writeAudit } from "@/lib/audit";

const submitSchema = z.object({
  eventId: z.string().min(1),
  submitterName: z.string().trim().min(3, "Bitte vollständigen Namen angeben").max(120),
  submitterRole: z.string().trim().min(2, "Bitte Funktion angeben").max(80),
  recipientEmail: z.string().trim().email("Bitte gültige Empfänger-E-Mail angeben"),
  signatureDataUrl: z.string().refine(isValidSignaturePng, "Bitte unterschreiben"),
  confirmed: z.literal(true, { message: "Bitte die Richtigkeit der Angaben bestätigen" }),
});

export interface SubmitResult {
  success?: boolean;
  error?: string;
  mailInfo?: string;
  mailSent?: boolean;
}

export async function submitApplication(input: z.input<typeof submitSchema>): Promise<SubmitResult> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };

  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." };
  const data = parsed.data;

  const bundle = await loadEventBundle(data.eventId, session.user.clubId);
  if (!bundle) return { error: "Maßnahme nicht gefunden." };
  if (bundle.event.isLocked) return { error: "Der Antrag wurde bereits eingereicht." };
  if (!bundle.compliance.readyToSubmit) {
    return {
      error: `Antrag unvollständig: ${bundle.compliance.checks
        .filter((c) => c.status === "error")
        .map((c) => c.label)
        .join(", ")}`,
    };
  }

  // Datensatz-Hash: friert Personen, Rollen und Unterschrifts-Hashes zum Einreichungszeitpunkt ein
  const canonical = JSON.stringify({
    event: bundle.event.id,
    fundingBody: bundle.event.fundingBody,
    entries: bundle.attendances
      .map((a) => [a.participantId, a.participantType, String(a.date), a.signature?.signatureHash ?? null])
      .sort(),
    submitter: data.submitterName,
  });
  const integrityHash = sha256Hex(canonical);
  const now = new Date();

  await db.orm.public.Event.where({ id: data.eventId }).update({
    isLocked: true,
    submittedAt: now,
    submitterName: data.submitterName,
    submitterRole: data.submitterRole,
    submitterSignatureCipher: encryptField(data.signatureDataUrl),
    submittedTo: data.recipientEmail,
    integrityHash,
    calculatedTotal: bundle.subsidy.secured.toFixed(2),
  });

  // Finales PDF erzeugen und versenden
  const finalBundle = await loadEventBundle(data.eventId, session.user.clubId);
  let mailInfo = "";
  let mailSent = false;
  try {
    const pdf = await buildEventPdf(finalBundle!, session.user.clubId);
    const res = await sendApplicationMail({
      to: data.recipientEmail,
      cc: session.user.email ?? undefined,
      subject: `Zuschussantrag ${bundle.event.fundingBody}: ${bundle.event.title} (${session.user.clubName})`,
      text: [
        "Sehr geehrte Damen und Herren,",
        "",
        `anbei erhalten Sie den Zuschussantrag inkl. Teilnahmeliste für die Maßnahme „${bundle.event.title}“ (${formatDateDe(bundle.event.startDate)} – ${formatDateDe(bundle.event.endDate)}).`,
        `Beantragter Zuschuss: ${bundle.subsidy.secured.toFixed(2).replace(".", ",")} €`,
        "",
        `Mit freundlichen Grüßen`,
        `${data.submitterName}, ${data.submitterRole}`,
        session.user.clubName,
        "",
        `Integritäts-Hash: ${integrityHash}`,
      ].join("\n"),
      pdf,
      filename: `Zuschussantrag_${bundle.event.fundingBody}.pdf`,
    });
    mailInfo = res.info;
    mailSent = res.sent;
  } catch (err) {
    console.error("[submitApplication] Versand fehlgeschlagen:", err);
    mailInfo = "Antrag gespeichert, E-Mail-Versand fehlgeschlagen – bitte PDF manuell senden.";
  }

  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "APPLICATION_SUBMITTED",
    entity: "Event",
    entityId: data.eventId,
    details: `an ${data.recipientEmail}; ${mailInfo}`,
  });

  revalidatePath(`/events/${data.eventId}`);
  revalidatePath(`/events/${data.eventId}/export`);
  revalidatePath("/dashboard");
  revalidatePath("/events");
  return { success: true, mailInfo, mailSent };
}
