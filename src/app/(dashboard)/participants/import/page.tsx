// src/app/(dashboard)/participants/import/page.tsx
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ImportWizard } from "@/components/import/ImportWizard";
import { panelClasses } from "@/components/ui/primitives";

export default function ParticipantImportPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href="/participants"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg transition-colors duration-150"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
          Zurück zu den Mitgliedern
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Mitglieder importieren
        </h1>
        <p className="text-sm text-muted">
          Bestehende Listen per Drag &amp; Drop übernehmen – Excel, CSV, PDF oder ein Foto der
          Papierliste (Texterkennung). Dubletten werden anhand Name + Geburtsdatum erkannt.
        </p>
      </div>

      <div className={`${panelClasses} p-6`}>
        <ImportWizard />
      </div>

      <p className="text-xs text-muted flex items-start gap-2">
        <ShieldCheck className="size-4 text-muted shrink-0" strokeWidth={1.75} />
        <span>
          Datenschutz: Die Datei wird ausschließlich lokal im Browser ausgelesen. Gespeichert werden
          nur die für den Förderantrag erforderlichen Angaben (Art. 5 Abs. 1 lit. c DSGVO). Für
          Kinder unter 16 Jahren wird automatisch eine offene Einwilligung angelegt, die vor der
          Einreichung einzuholen ist.
        </span>
      </p>
    </div>
  );
}
