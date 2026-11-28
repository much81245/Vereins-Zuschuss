// src/app/(dashboard)/participants/import/page.tsx
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ImportWizard } from "@/components/import/ImportWizard";

export default function ParticipantImportPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/participants"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Zurück zu den Teilnehmenden
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">Teilnehmende importieren</h1>
        <p className="text-sm text-slate-500 mt-1">
          Bestehende Listen per Drag &amp; Drop übernehmen – Excel, CSV, PDF oder ein Foto der
          Papierliste (Texterkennung). Dubletten werden anhand Name + Geburtsdatum erkannt.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <ImportWizard />
      </div>

      <p className="text-xs text-slate-500 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
        Datenschutz: Die Datei wird ausschließlich lokal im Browser ausgelesen. Gespeichert werden nur
        die für den Förderantrag erforderlichen Angaben (Art. 5 Abs. 1 lit. c DSGVO). Für Kinder unter
        16 Jahren wird automatisch eine offene Einwilligung angelegt, die vor der Einreichung
        einzuholen ist.
      </p>
    </div>
  );
}
