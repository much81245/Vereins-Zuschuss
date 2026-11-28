// src/lib/pdf/buildEventPdf.ts
// Baut aus einem EventBundle die Eingabe für das MSJ-Formular und erzeugt das PDF.

import { decryptField } from "@/lib/crypto/fieldEncryption";
import { formatDateDe, type EventBundle } from "@/lib/events/eventData";
import { verifyEventIntegrity } from "@/actions/signature.actions";
import { generateMsjPdf } from "@/lib/pdf/generateMsjPdf";

function pngBytes(cipher: string | null): Uint8Array | null {
  const dataUrl = decryptField(cipher);
  if (!dataUrl?.startsWith("data:image/png;base64,")) return null;
  return new Uint8Array(Buffer.from(dataUrl.split(",")[1]!, "base64"));
}

export async function buildEventPdf(bundle: EventBundle, clubId: string): Promise<Uint8Array> {
  const { event: ev, people, compliance, program, subsidy } = bundle;
  const integrity = await verifyEventIntegrity(ev.id, clubId);

  const byName = (a: { lastName: string; firstName: string }, b: { lastName: string; firstName: string }) =>
    a.lastName.localeCompare(b.lastName, "de") || a.firstName.localeCompare(b.firstName, "de");

  const supervisors = people
    .filter((p) => p.role === "SUPERVISOR")
    .sort(byName)
    .map((p) => ({
      name: p.name,
      juleicaNumber: p.juleicaNumber ?? (p.hasAcceptedLicense ? "Nachweis anbei" : "—"),
      fullAddress: `${p.street}, ${p.zip} ${p.city}`,
      age: p.age,
      signaturePng: pngBytes(p.signatureCipher),
      signatureText: p.signatureHashPreview ? `SIG:${p.signatureHashPreview}` : "",
    }));

  const participants = people
    .filter((p) => p.role === "PARTICIPANT")
    .sort(byName)
    .map((p) => ({
      name: p.name,
      street: p.street,
      zip: p.zip,
      city: p.city,
      age: p.age,
      signaturePng: pngBytes(p.signatureCipher),
      signatureText: p.signatureHashPreview ? `SIG:${p.signatureHashPreview}` : "",
    }));

  const submitter =
    ev.submittedAt && ev.submitterName
      ? {
          name: ev.submitterName,
          role: ev.submitterRole ?? "Vereinsvertretung",
          signedAt: `${ev.club?.city ?? ""}, ${formatDateDe(ev.submittedAt)}`,
          signaturePng: pngBytes(ev.submitterSignatureCipher),
        }
      : null;

  return generateMsjPdf({
    clubName: ev.club?.name ?? "",
    clubAddress: ev.club ? `${ev.club.street}, ${ev.club.zip} ${ev.club.city}` : "",
    eventTitle: ev.title,
    eventTypeLabel:
      ev.eventType === "DAY_CAMP"
        ? `Tagesmaßnahme (${ev.durationHours ?? 0} Std./Tag)`
        : `Freizeit mit ${ev.overnightCount ?? 0} Übernachtungen`,
    location: ev.location,
    startDateDe: formatDateDe(ev.startDate),
    endDateDe: formatDateDe(ev.endDate),
    fundingBody: ev.fundingBody,
    programName: program.name,
    subsidyExpectedEur: subsidy.expected.toFixed(2).replace(".", ","),
    subsidySecuredEur: subsidy.secured.toFixed(2).replace(".", ","),
    supervisors,
    participants,
    checks: compliance.checks,
    submitter,
    integrityValid: integrity.valid,
    integrityDetails: integrity.details,
    datasetHash: ev.integrityHash,
  });
}
