// src/app/consent/[token]/page.tsx
import { Suspense } from "react";
import { connection } from "next/server";
import { ShieldAlert, CheckCircle2 } from "lucide-react";
import { db } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto/fieldEncryption";
import { RemoteConsentClient } from "@/components/participants/RemoteConsentClient";
import { badgeClasses, panelClasses } from "@/components/ui/primitives";

async function ConsentTokenContent({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const tokenHash = sha256Hex(token);

  const record = await db.orm.public.VerificationToken
    .where({ token: tokenHash })
    .first();

  if (!record || !record.identifier.startsWith("consent:") || new Date(String(record.expires)) < new Date()) {
    return (
      <div className={`${panelClasses} border-warning/30 p-6 space-y-2`}>
        <div className="flex items-center gap-2 text-warning">
          <ShieldAlert className="size-4 shrink-0" strokeWidth={1.75} />
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Einwilligungs-Link ungültig oder bereits verwendet
          </h1>
        </div>
        <p className="text-sm text-muted">
          Dieser Einmal-Link wurde bereits eingelöst oder ist abgelaufen.
        </p>
      </div>
    );
  }

  const participantId = record.identifier.slice(8);
  const participant = await db.orm.public.Participant
    .where({ id: participantId })
    .include("club", (c) => c.select("name"))
    .include("consent", (c) => c.select("status"))
    .first();

  if (!participant) {
    return (
      <div className={`${panelClasses} p-6 space-y-2`}>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Eintrag nicht gefunden</h1>
      </div>
    );
  }

  const childName = `${participant.firstName} ${participant.lastName}`;
  const clubName = participant.club?.name ?? "Verein";

  if (participant.consent?.status === "GRANTED") {
    return (
      <div className={`${panelClasses} border-success/30 p-6 space-y-2`}>
        <div className="flex items-center gap-2 text-success">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} />
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Einwilligung liegt bereits vor
          </h1>
        </div>
        <p className="text-sm text-muted">
          Für {childName} wurde die DSGVO-Einwilligung bereits dokumentiert.
        </p>
      </div>
    );
  }

  return (
    <div className={`${panelClasses} p-6 space-y-6`}>
      <div className="border-b border-border pb-4 space-y-1.5">
        <span className={badgeClasses("accent")}>{clubName}</span>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          DSGVO-Einwilligung (U16)
        </h1>
        <p className="text-sm text-muted">Mitglied: {childName}</p>
      </div>

      <RemoteConsentClient token={token} childName={childName} clubName={clubName} />
    </div>
  );
}

export default function ConsentTokenPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="min-h-screen bg-bg py-8 px-6">
      <div className="max-w-xl mx-auto">
        <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
          <ConsentTokenContent params={params} />
        </Suspense>
      </div>
    </div>
  );
}
