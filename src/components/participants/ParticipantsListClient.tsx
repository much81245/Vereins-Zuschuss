// src/components/participants/ParticipantsListClient.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShieldAlert, Award, ChevronRight, Mail, MailX, Copy, Check, X } from "lucide-react";
import { sendConsentReminderBulk } from "@/actions/participant.actions";
import {
  badgeClasses,
  buttonClasses,
  cn,
  inputClasses,
  panelClasses,
} from "@/components/ui/primitives";

export interface ParticipantListItem {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  age: number;
  email: string | null;
  zip: string;
  city: string;
  municipalityType: string;
  consentStatus: string | null;
  licenseCount: number;
}

type MunicipalityValue = "STADT_MUENCHEN" | "LANDKREIS" | "OTHER";
type AgeRangeValue = "U16" | "6_11" | "12_15" | "16_22" | "23_PLUS";

const MUNICIPALITY_OPTIONS: ReadonlyArray<{ value: MunicipalityValue; label: string }> = [
  { value: "STADT_MUENCHEN", label: "München (MSJ)" },
  { value: "LANDKREIS", label: "Landkreis (KJR)" },
  { value: "OTHER", label: "Sonstige" },
];

const AGE_OPTIONS: ReadonlyArray<{ value: AgeRangeValue; label: string }> = [
  { value: "U16", label: "U16" },
  { value: "6_11", label: "6–11 J." },
  { value: "12_15", label: "12–15 J." },
  { value: "16_22", label: "16–22 J." },
  { value: "23_PLUS", label: "23+ J." },
];

function matchesAgeRange(age: number, range: AgeRangeValue): boolean {
  if (range === "U16") return age < 16;
  if (range === "6_11") return age >= 6 && age <= 11;
  if (range === "12_15") return age >= 12 && age <= 15;
  if (range === "16_22") return age >= 16 && age <= 22;
  return age >= 23;
}

function toggleInSet<T>(prev: Set<T>, value: T): Set<T> {
  const next = new Set(prev);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

export function ParticipantsListClient({
  participants,
}: {
  participants: ParticipantListItem[];
}) {
  const [query, setQuery] = useState("");
  const [onlyMissingConsent, setOnlyMissingConsent] = useState(false);
  const [onlyNoEmail, setOnlyNoEmail] = useState(false);
  const [municipalities, setMunicipalities] = useState<Set<MunicipalityValue>>(new Set());
  const [ageRanges, setAgeRanges] = useState<Set<AgeRangeValue>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [mailFeedback, setMailFeedback] = useState<{
    tone: "ok" | "warn" | "err";
    msg: string;
    links?: Array<{ participantId: string; name: string; email: string; consentUrl: string }>;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const missingConsentTotal = participants.filter(
    (p) => p.age < 16 && p.consentStatus !== "GRANTED"
  ).length;
  const noEmailTotal = participants.filter((p) => !p.email).length;

  const hasActiveFilters =
    onlyMissingConsent || onlyNoEmail || municipalities.size > 0 || ageRanges.size > 0;

  const q = query.trim().toLowerCase();

  const filtered = participants.filter((p) => {
    if (onlyMissingConsent && !(p.age < 16 && p.consentStatus !== "GRANTED")) {
      return false;
    }
    if (onlyNoEmail && p.email) {
      return false;
    }
    if (municipalities.size > 0) {
      const type: MunicipalityValue =
        p.municipalityType === "STADT_MUENCHEN" || p.municipalityType === "LANDKREIS"
          ? p.municipalityType
          : "OTHER";
      if (!municipalities.has(type)) return false;
    }
    if (ageRanges.size > 0) {
      let anyMatch = false;
      for (const r of ageRanges) {
        if (matchesAgeRange(p.age, r)) {
          anyMatch = true;
          break;
        }
      }
      if (!anyMatch) return false;
    }

    if (!q) return true;
    return (
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
      p.zip.includes(q) ||
      p.city.toLowerCase().includes(q)
    );
  });

  function clearFilters() {
    setOnlyMissingConsent(false);
    setOnlyNoEmail(false);
    setMunicipalities(new Set());
    setAgeRanges(new Set());
    setMailFeedback(null);
  }

  const u16WithEmail = filtered.filter(
    (p) => p.age < 16 && p.consentStatus !== "GRANTED" && Boolean(p.email)
  );
  const u16WithoutEmail = filtered.filter(
    (p) => p.age < 16 && p.consentStatus !== "GRANTED" && !p.email
  );

  async function sendConsentMails(ids: string[], singleName?: string) {
    setBusy(true);
    setMailFeedback(null);
    const res = await sendConsentReminderBulk(ids);
    setBusy(false);
    setSendingId(null);

    if (res.error) {
      setMailFeedback({ tone: "err", msg: res.error });
      return;
    }
    if (res.links.length === 0) {
      setMailFeedback({
        tone: "warn",
        msg: singleName
          ? `Bei ${singleName} ist keine E-Mail-Adresse hinterlegt.`
          : "Bei den gefilterten U16-Mitgliedern ist keine E-Mail-Adresse hinterlegt.",
      });
      return;
    }
    if (res.mailConfigured) {
      setMailFeedback({
        tone: "ok",
        msg: singleName
          ? `Einwilligungs-Mail für ${singleName} an die Eltern verschickt.`
          : `${res.sentCount} Rundmail(s) an die Eltern verschickt${
              res.skippedNoEmail ? ` (${res.skippedNoEmail} ohne E-Mail)` : ""
            }.`,
      });
    } else {
      setMailFeedback({
        tone: "warn",
        msg: `Keine E-Mail versendet: Es ist noch kein E-Mail-Anbieter (RESEND_API_KEY oder SMTP_*) konfiguriert. ${res.links.length} Einmal-Link(s) wurden unten erzeugt:`,
        links: res.links,
      });
    }
  }

  async function handleBulkConsentMail() {
    await sendConsentMails(filtered.map((p) => p.id));
  }

  async function handleSingleConsentMail(p: ParticipantListItem) {
    setSendingId(p.id);
    await sendConsentMails([p.id], `${p.firstName} ${p.lastName}`);
  }

  async function copyLink(id: string, url: string) {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500);
  }

  const chipCls = (active: boolean) =>
    cn(
      "h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 whitespace-nowrap",
      active
        ? "border-accent bg-accent-soft text-accent"
        : "border-border bg-surface text-muted hover:bg-subtle hover:text-fg"
    );

  return (
    <div className={`${panelClasses} overflow-visible`}>
      <div className="p-4 border-b border-border space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="size-4 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, PLZ oder Ort…"
              className={`${inputClasses} pl-8`}
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className={buttonClasses("ghost", "text-xs")}
            >
              <X className="size-3.5" strokeWidth={1.75} />
              Zurücksetzen
            </button>
          )}

          <span className="text-xs font-medium text-muted ml-auto shrink-0 tabular-nums">
            {filtered.length} / {participants.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {missingConsentTotal > 0 && (
            <button
              type="button"
              aria-pressed={onlyMissingConsent}
              onClick={() => {
                setOnlyMissingConsent((v) => !v);
                setMailFeedback(null);
              }}
              className={chipCls(onlyMissingConsent)}
            >
              <ShieldAlert className="size-3.5" strokeWidth={1.75} />
              Einwilligung fehlt ({missingConsentTotal})
            </button>
          )}

          {noEmailTotal > 0 && (
            <button
              type="button"
              aria-pressed={onlyNoEmail}
              onClick={() => setOnlyNoEmail((v) => !v)}
              className={chipCls(onlyNoEmail)}
            >
              <MailX className="size-3.5" strokeWidth={1.75} />
              Keine E-Mail ({noEmailTotal})
            </button>
          )}

          <span className="h-4 w-px bg-border mx-1 hidden sm:inline-block" aria-hidden="true" />

          {MUNICIPALITY_OPTIONS.map((opt) => {
            const active = municipalities.has(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setMunicipalities((prev) => toggleInSet(prev, opt.value))}
                className={chipCls(active)}
              >
                {opt.label}
              </button>
            );
          })}

          <span className="h-4 w-px bg-border mx-1 hidden sm:inline-block" aria-hidden="true" />

          {AGE_OPTIONS.map((opt) => {
            const active = ageRanges.has(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setAgeRanges((prev) => toggleInSet(prev, opt.value))}
                className={chipCls(active)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {onlyMissingConsent && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/30 bg-warning/10 px-3 py-2">
            <p className="text-xs text-warning tabular-nums">
              {filtered.length} unter 16 ohne Einwilligung
              {u16WithoutEmail.length > 0 ? ` (${u16WithoutEmail.length} ohne E-Mail)` : ""}
            </p>
            <button
              type="button"
              disabled={busy || u16WithEmail.length === 0}
              onClick={handleBulkConsentMail}
              className={buttonClasses("secondary", "text-xs")}
            >
              <Mail className="size-3.5" strokeWidth={1.75} />
              {busy
                ? "Wird versendet…"
                : `Rundmail an Eltern senden (${u16WithEmail.length})`}
            </button>
          </div>
        )}

        {mailFeedback && (
          <div
            className={cn(
              "rounded-md border px-3 py-2 text-xs space-y-2",
              mailFeedback.tone === "ok"
                ? "border-success/30 bg-success/10 text-success"
                : mailFeedback.tone === "warn"
                ? "border-warning/30 bg-warning/10 text-warning"
                : "border-danger/30 bg-danger/10 text-danger"
            )}
          >
            <p>{mailFeedback.msg}</p>
            {mailFeedback.links && mailFeedback.links.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {mailFeedback.links.map((l) => (
                  <li
                    key={l.participantId}
                    className="flex items-center justify-between gap-2 bg-surface rounded-md border border-border px-2.5 py-1.5 text-fg"
                  >
                    <span className="font-medium shrink-0">{l.name}</span>
                    <a
                      href={l.consentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline truncate font-mono"
                    >
                      {l.consentUrl}
                    </a>
                    <button
                      type="button"
                      onClick={() => copyLink(l.participantId, l.consentUrl)}
                      className={buttonClasses("ghost", "shrink-0")}
                    >
                      {copiedId === l.participantId ? (
                        <Check className="size-3.5 text-success" strokeWidth={1.75} />
                      ) : (
                        <Copy className="size-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 text-sm text-muted">Keine passenden Einträge gefunden.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border h-9 text-xs font-medium text-muted text-left">
                <th className="px-4 font-medium">Name</th>
                <th className="px-4 font-medium">Wohnort</th>
                <th className="px-4 font-medium text-right">Alter</th>
                <th className="px-4 font-medium">Status</th>
                <th className="px-4 font-medium w-8"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr
                  key={p.id}
                  className="h-10 border-b border-border last:border-b-0 hover:bg-subtle transition-colors duration-150"
                >
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link
                        href={`/participants/${p.id}`}
                        className="font-medium text-fg hover:text-accent transition-colors duration-150 truncate"
                      >
                        {p.lastName}, {p.firstName}
                      </Link>
                      {p.licenseCount > 0 && (
                        <span className={badgeClasses("neutral", "shrink-0 whitespace-nowrap")}>
                          <Award className="size-3" strokeWidth={1.75} />
                          Lizenz{p.licenseCount > 1 ? ` (${p.licenseCount})` : ""}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-xs text-muted whitespace-nowrap">
                    {p.zip} {p.city}
                  </td>
                  <td className="px-4 py-2 text-right text-xs text-muted tabular-nums whitespace-nowrap">
                    {p.age} J. ({p.dateOfBirth})
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {(() => {
                      const needsConsent = p.age < 16 && p.consentStatus !== "GRANTED";
                      if (!needsConsent && p.email) {
                        return <span className="text-xs text-faint">—</span>;
                      }
                      return (
                        <div className="flex items-center gap-2">
                          {needsConsent && (
                            <span
                              title="U16-Einwilligung fehlt noch"
                              className={badgeClasses("warning")}
                            >
                              <ShieldAlert className="size-3" strokeWidth={1.75} />
                              Einwilligung offen
                            </span>
                          )}
                          {needsConsent && p.email && onlyMissingConsent && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSingleConsentMail(p)}
                              title={`Eltern-Einwilligung per E-Mail an ${p.email} anfordern`}
                              className={buttonClasses("secondary", "h-7 px-2 text-xs")}
                            >
                              <Mail className="size-3.5" strokeWidth={1.75} />
                              {sendingId === p.id ? "Sendet…" : "Mail"}
                            </button>
                          )}
                          {!p.email && (
                            <Link
                              href={`/participants/${p.id}`}
                              aria-label={`Keine E-Mail-Adresse bei ${p.firstName} ${p.lastName} hinterlegt`}
                              className="relative inline-flex items-center justify-center rounded-sm p-1 text-muted hover:text-fg hover:bg-subtle transition-colors duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                            >
                              <MailX className="size-4" strokeWidth={1.75} />
                              <span
                                role="tooltip"
                                className="pointer-events-none absolute right-0 bottom-full mb-1.5 z-30 w-60 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-visible:opacity-100 group-focus-visible:visible transition-opacity duration-150 whitespace-normal"
                              >
                                Keine E-Mail hinterlegt – für Unterschriften- oder Einwilligungs-Links im Profil ergänzen.
                              </span>
                            </Link>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link
                      href={`/participants/${p.id}`}
                      aria-label={`${p.firstName} ${p.lastName} öffnen`}
                      className="inline-flex text-muted hover:text-fg"
                    >
                      <ChevronRight className="size-4" strokeWidth={1.75} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
