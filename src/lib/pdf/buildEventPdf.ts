// src/lib/pdf/buildEventPdf.ts
// Baut aus einem EventBundle die Eingabe für das MSJ-Formular und erzeugt das PDF.

import { decryptField } from "@/lib/crypto/fieldEncryption";
import { formatDateDe, type EventBundle } from "@/lib/events/eventData";
import { verifyEventIntegrity } from "@/actions/signature.actions";
import { generateMsjPdf } from "@/lib/pdf/generateMsjPdf";
import {
  detectMunicipalityType,
  optimizeSplitWithSupervisors,
} from "@/lib/subsidy/municipalityDetector";
import { FUNDING_PROGRAMS } from "@/lib/subsidy/programs";

export type PdfScope = "ALL" | "MSJ" | "KJR" | "OTHER";

function pngBytes(cipher: string | null): Uint8Array | null {
  const dataUrl = decryptField(cipher);
  if (!dataUrl?.startsWith("data:image/png;base64,")) return null;
  return new Uint8Array(Buffer.from(dataUrl.split(",")[1]!, "base64"));
}

export async function buildEventPdf(
  bundle: EventBundle,
  clubId: string,
  scope: PdfScope = "ALL"
): Promise<Uint8Array> {
  const { event: ev, people, compliance, program, subsidy } = bundle;
  const integrity = await verifyEventIntegrity(ev.id, clubId);

  const byName = (a: { lastName: string; firstName: string }, b: { lastName: string; firstName: string }) =>
    a.lastName.localeCompare(b.lastName, "de") || a.firstName.localeCompare(b.firstName, "de");

  const split =
    scope === "MSJ" || scope === "KJR"
      ? optimizeSplitWithSupervisors(people, {
          eventType: ev.eventType,
          overnightCount: ev.overnightCount,
          primaryFundingBody: ev.fundingBody,
        })
      : null;

  const rawSupervisors =
    scope === "MSJ" && split
      ? split.msj.supervisors
      : scope === "KJR" && split
      ? split.kjr.supervisors
      : people.filter((p) => p.role === "SUPERVISOR");

  const supervisors = [...rawSupervisors]
    .sort(byName)
    .map((p) => ({
      name: p.name,
      juleicaNumber: p.juleicaNumber ?? (p.hasAcceptedLicense ? "Nachweis anbei" : "—"),
      fullAddress: `${p.street}, ${p.zip} ${p.city}`,
      age: p.age,
      signaturePng: pngBytes(p.signatureCipher),
      signatureText: p.signatureHashPreview ? `SIG:${p.signatureHashPreview}` : "",
    }));

  const matchesScope = (zip: string) => {
    if (scope === "ALL") return true;
    const m = detectMunicipalityType(zip);
    if (scope === "MSJ") return m === "STADT_MUENCHEN";
    if (scope === "KJR") return m === "LANDKREIS";
    return m !== "STADT_MUENCHEN" && m !== "LANDKREIS";
  };

  const rawParticipants = people
    .filter((p) => p.role === "PARTICIPANT" && matchesScope(p.zip))
    .sort(byName);

  const participants = rawParticipants.map((p) => ({
    name: p.name,
    street: p.street,
    zip: p.zip,
    city: p.city,
    age: p.age,
    signaturePng: pngBytes(p.signatureCipher),
    signatureText: p.signatureHashPreview ? `SIG:${p.signatureHashPreview}` : "",
  }));

  const effectiveProgram =
    scope === "KJR" || scope === "MSJ" ? FUNDING_PROGRAMS[scope] : program;
  const effectiveBody = scope === "KJR" || scope === "MSJ" ? scope : ev.fundingBody;
  const effectiveProgramName =
    scope === "ALL"
      ? `${program.name} (alle Wohnorte)`
      : scope === "OTHER"
      ? `${program.name} (Sonstige Wohnorte)`
      : scope !== ev.fundingBody
      ? `${effectiveProgram.name} (Teil-Liste)`
      : program.name;

  let expectedNum = subsidy.expected;
  let securedNum = subsidy.secured;
  if (scope !== "ALL" && scope !== ev.fundingBody) {
    if (scope === "OTHER") {
      expectedNum = 0;
      securedNum = 0;
    } else {
      const elig = rawParticipants.filter(
        (p) => p.age >= effectiveProgram.limits.minAge && p.age < effectiveProgram.limits.maxAge
      );
      const rateFor = (entries: number) =>
        ev.eventType === "OVERNIGHT_CAMP"
          ? Math.min(ev.overnightCount ?? 0, effectiveProgram.limits.maxOvernights) *
            effectiveProgram.rates.overnight
          : entries * effectiveProgram.rates.dayCamp;
      if (elig.length >= effectiveProgram.limits.minParticipants) {
        expectedNum = elig.reduce((sum, p) => sum + rateFor(p.entries), 0);
        securedNum = elig
          .filter((p) => p.signedEntries > 0)
          .reduce((sum, p) => sum + rateFor(p.entries), 0);
      } else {
        expectedNum = 0;
        securedNum = 0;
      }
    }
  }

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
    fundingBody: effectiveBody,
    programName: effectiveProgramName,
    subsidyExpectedEur: expectedNum.toFixed(2).replace(".", ","),
    subsidySecuredEur: securedNum.toFixed(2).replace(".", ","),
    supervisors,
    participants,
    checks: compliance.checks,
    submitter,
    integrityValid: integrity.valid,
    integrityDetails: integrity.details,
    datasetHash: ev.integrityHash,
  });
}
