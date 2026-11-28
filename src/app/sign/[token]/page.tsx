// src/app/sign/[token]/page.tsx
import { Suspense } from "react";
import { connection } from "next/server";
import { ShieldAlert, Lock, CalendarDays } from "lucide-react";
import { db } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto/fieldEncryption";
import { formatDateDe } from "@/lib/events/eventData";
import { RemoteSignClient } from "@/components/signature/RemoteSignClient";
import { badgeClasses, panelClasses } from "@/components/ui/primitives";

async function SignTokenContent({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const tokenHash = sha256Hex(token);

  const record = await db.orm.public.VerificationToken
    .where({ token: tokenHash })
    .first();

  if (!record || !record.identifier.startsWith("sign:") || new Date(String(record.expires)) < new Date()) {
    return (
      <div className={`${panelClasses} border-warning/30 p-6 space-y-2`}>
        <div className="flex items-center gap-2 text-warning">
          <ShieldAlert className="size-4 shrink-0" strokeWidth={1.75} />
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Unterschriften-Link ungültig oder bereits verwendet
          </h1>
        </div>
        <p className="text-sm text-muted">
          Dieser Einmal-Link wurde bereits eingelöst oder ist abgelaufen. Bitte wende dich bei Bedarf an
          deinen Verein.
        </p>
      </div>
    );
  }

  const attendanceId = record.identifier.slice(5);
  const attendance = await db.orm.public.DailyAttendance
    .where({ id: attendanceId })
    .include("participant", (p) => p.select("firstName", "lastName"))
    .include("event", (e) =>
      e
        .select("id", "title", "startDate", "endDate", "location", "isLocked")
        .include("club", (c) => c.select("name"))
    )
    .include("signature", (s) => s.select("id"))
    .first();

  if (!attendance || !attendance.event || !attendance.participant) {
    return (
      <div className={`${panelClasses} p-6 space-y-2`}>
        <h1 className="text-xl font-semibold tracking-tight text-fg">Eintrag nicht gefunden</h1>
        <p className="text-sm text-muted">Die zugehörige Maßnahme existiert nicht mehr.</p>
      </div>
    );
  }

  if (attendance.event.isLocked || attendance.signature) {
    return (
      <div className={`${panelClasses} p-6 space-y-2`}>
        <div className="flex items-center gap-2 text-muted">
          <Lock className="size-4 shrink-0" strokeWidth={1.75} />
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Unterschrift bereits erfasst
          </h1>
        </div>
        <p className="text-sm text-muted">
          Für {attendance.participant.firstName} {attendance.participant.lastName} liegt bereits eine
          Unterschrift vor bzw. die Maßnahme wurde abgeschlossen.
        </p>
      </div>
    );
  }

  const participantName = `${attendance.participant.firstName} ${attendance.participant.lastName}`;
  const clubName = attendance.event.club?.name ?? "Verein";

  return (
    <div className={`${panelClasses} p-4 sm:p-6 space-y-4 sm:space-y-6`}>
      <div className="border-b border-border pb-3 sm:pb-4 space-y-1.5">
        <span className={badgeClasses("accent")}>{clubName}</span>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-fg">
          {attendance.event.title}
        </h1>
        <p className="text-xs sm:text-sm text-muted flex items-center gap-1.5">
          <CalendarDays className="size-4 text-muted shrink-0" strokeWidth={1.75} />
          {formatDateDe(attendance.event.startDate)} – {formatDateDe(attendance.event.endDate)}
          {attendance.event.location ? ` · ${attendance.event.location}` : ""}
        </p>
      </div>

      <RemoteSignClient
        token={token}
        participantName={participantName}
        eventTitle={attendance.event.title}
        clubName={clubName}
      />
    </div>
  );
}

export default function SignTokenPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="min-h-screen bg-bg py-4 sm:py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        <Suspense fallback={<div className="h-64 rounded-lg bg-subtle animate-pulse" />}>
          <SignTokenContent params={params} />
        </Suspense>
      </div>
    </div>
  );
}
