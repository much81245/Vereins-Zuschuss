// src/app/(dashboard)/events/[eventId]/export/page.tsx
import fs from "fs";
import path from "path";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Download,
  ShieldCheck,
  AlertTriangle,
  FileCheck2,
  Info,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { verifyEventIntegrity } from "@/actions/signature.actions";

async function ExportContent({ eventId }: { eventId: string }) {
  const session = await auth();
  const ev = await db.orm.public.Event
    .where({ id: eventId, clubId: session!.user.clubId })
    .first();

  if (!ev) notFound();

  const integrity = await verifyEventIntegrity(eventId);
  const templateExists = fs.existsSync(
    path.join(process.cwd(), "public", "templates", "msj-teilnahmeliste.pdf")
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <Link
          href={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zur Maßnahme
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">
          PDF-Export & Audit-Protokoll — {ev.title}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Exportiert die MSJ-Teilnahmeliste (Betreuende 1–10, Teilnehmende 1–60)
          inklusive 1-seitigem „Certificate of Integrity“.
        </p>
      </div>

      {/* Vorlagen-Status */}
      <div
        className={`rounded-2xl border p-4 flex items-start gap-3 text-sm ${
          templateExists
            ? "border-green-200 bg-green-50 text-green-900"
            : "border-blue-200 bg-blue-50 text-blue-900"
        }`}
      >
        <Info className="h-5 w-5 shrink-0 mt-0.5" />
        <div>
          {templateExists ? (
            <p>
              <strong>Offizielle MSJ-PDF-Vorlage aktiv:</strong> Die Daten
              werden direkt in{" "}
              <code className="font-mono text-xs">
                public/templates/msj-teilnahmeliste.pdf
              </code>{" "}
              eingetragen.
            </p>
          ) : (
            <p>
              <strong>Hinweis zur Original-Vorlage:</strong> Aktuell wird ein
              layout-identisches MSJ-Formular erzeugt. Wenn du deine originale
              MSJ-PDF-Datei unter{" "}
              <code className="font-mono text-xs bg-blue-100 px-1.5 py-0.5 rounded">
                public/templates/msj-teilnahmeliste.pdf
              </code>{" "}
              ablegst, werden die Daten automatisch direkt in dieses Original-PDF
              geschrieben.
            </p>
          )}
        </div>
      </div>

      {/* Integritäts-Check */}
      <div
        className={`rounded-2xl border p-6 shadow-sm space-y-4 ${
          integrity.valid
            ? "border-green-200 bg-white"
            : "border-red-300 bg-red-50"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {integrity.valid ? (
              <ShieldCheck className="h-7 w-7 text-green-600" />
            ) : (
              <AlertTriangle className="h-7 w-7 text-red-600" />
            )}
            <div>
              <h2 className="font-semibold text-slate-900">
                Certificate of Integrity
              </h2>
              <p className="text-sm text-slate-600">
                {integrity.valid
                  ? `Alle ${integrity.details.length} Unterschriften-Hashes sind kryptografisch verifiziert.`
                  : "Achtung: Mindestens ein Hash in der Kette weicht ab!"}
              </p>
            </div>
          </div>

          <a
            href={`/api/events/${eventId}/pdf`}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Download className="h-4 w-4" />
            MSJ-PDF herunterladen
          </a>
        </div>

        {integrity.details.length > 0 && (
          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Verifizierte Signaturen ({integrity.details.length})
            </h3>
            <ul className="divide-y divide-slate-100 text-xs">
              {integrity.details.map((d) => (
                <li
                  key={d.attendanceId}
                  className="py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-mono text-slate-700">
                    <FileCheck2 className="inline h-3.5 w-3.5 text-green-600 mr-1.5" />
                    Hash: <strong>{d.hashPreview}</strong>
                  </span>
                  <span className="text-slate-500">{d.signedAt}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default async function EventExportPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;

  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      }
    >
      <ExportContent eventId={eventId} />
    </Suspense>
  );
}
