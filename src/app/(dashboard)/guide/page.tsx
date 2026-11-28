// src/app/(dashboard)/guide/page.tsx
import { BookOpen, CheckCircle2, XCircle, Euro, Clock, Users } from "lucide-react";

export default function GuidePage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="flex items-center gap-2 text-blue-600 text-sm font-semibold mb-1">
          <BookOpen className="h-4 w-4" />
          <span>Wissensdatenbank</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          In-App Förder-Guide (MSJ · BSJ · KJR)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Die wichtigsten Regeln für rechtssichere und erfolgreiche
          Zuschussanträge im Sportverein.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <Euro className="h-5 w-5 text-emerald-600 mb-2" />
          <h2 className="font-semibold text-slate-900">Fördersätze</h2>
          <p className="text-sm text-slate-600 mt-1">
            <strong>5,00 €</strong> pro Tag & Person bei Tagesmaßnahmen (ab 2 Std.).
            <br />
            <strong>12,00 €</strong> pro Übernachtung (max. 21 Nächte = 252 €).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <Users className="h-5 w-5 text-blue-600 mb-2" />
          <h2 className="font-semibold text-slate-900">Alter & Schlüssel</h2>
          <p className="text-sm text-slate-600 mt-1">
            Förderfähig sind Kinder & Jugendliche von <strong>6 bis 23 Jahren</strong>.
            Betreuungsschlüssel: mind. <strong>1:15</strong> mit gültiger Juleica
            oder Übungsleiter-Lizenz.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <Clock className="h-5 w-5 text-amber-600 mb-2" />
          <h2 className="font-semibold text-slate-900">6-Wochen-Frist</h2>
          <p className="text-sm text-slate-600 mt-1">
            Verwendungsnachweise und unterschriebene Teilnehmerlisten müssen
            spätestens <strong>6 Wochen nach Ende</strong> der Maßnahme
            eingereicht werden.
          </p>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-green-200 bg-green-50/50 p-6 space-y-3">
          <h2 className="font-semibold text-green-900 flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            Förderfähig (Überfachliche Jugendarbeit)
          </h2>
          <ul className="text-sm text-green-900 space-y-2 list-disc pl-5">
            <li>Mehrtägige Jugendfreizeiten & Zeltlager mit Gemeinschaftsprogramm</li>
            <li>Tagesausflüge, Ferienprogramme, Team- & Demokratiebildung</li>
            <li>Kreative Workshops, Spieleabende und außersportliche Bildung</li>
            <li>Jugendleiter-Aus- und Fortbildungen (Juleica)</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-red-200 bg-red-50/50 p-6 space-y-3">
          <h2 className="font-semibold text-red-900 flex items-center gap-2">
            <XCircle className="h-5 w-5 text-red-600" />
            Nicht förderfähig
          </h2>
          <ul className="text-sm text-red-900 space-y-2 list-disc pl-5">
            <li>Reguläres wöchentliches Sport- und Mannschaftstraining</li>
            <li>Reine Wettkampffahrten, Ligaspiele oder Turnierteilnahmen</li>
            <li>Maßnahmen unter 2 Stunden Dauer</li>
            <li>Teilnehmende unter 6 oder ab 24 Jahren (als Förderempfänger)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
