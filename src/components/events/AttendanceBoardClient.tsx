// src/components/events/AttendanceBoardClient.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  PenLine,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  X,
  Award,
  GripVertical,
  UploadCloud,
  Users,
  ShieldCheck,
  Plus,
  PlayCircle,
  Mail,
  MailX,
  Copy,
  Check,
} from "lucide-react";
import { addAttendanceBulk, removeAttendancePerson } from "@/actions/event.actions";
import { sendAllSignatureLinks, sendSignatureLink } from "@/actions/signature.actions";
import { SignatureCanvas } from "@/components/signature/SignatureCanvas";
import { ImportWizard } from "@/components/import/ImportWizard";
import { InfoTip } from "@/components/ui/InfoTip";
import type { MunicipalityType } from "@/types/subsidy.types";
import {
  badgeClasses,
  buttonClasses,
  cn,
  inputClasses,
  panelClasses,
} from "@/components/ui/primitives";

export interface EventPersonRow {
  attendanceId: string;
  participantId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  participantType: "PARTICIPANT" | "SUPERVISOR";
  firstDate: string;
  daysCount: number;
  totalSubsidyRate: number;
  subsidyEligible: boolean;
  ageEligible: boolean;
  residenceOk: boolean;
  municipality?: MunicipalityType;
  hasAcceptedLicense: boolean;
  consentMissing: boolean;
  signatureHashPreview: string | null;
  signedAt: string | null;
}

function getRowIssues(row: EventPersonRow): string[] {
  const issues: string[] = [];
  if (!row.signatureHashPreview) issues.push("Unterschrift fehlt");
  if (row.consentMissing) issues.push("U16-Einwilligung fehlt");
  if (row.participantType === "SUPERVISOR" && !row.hasAcceptedLicense) {
    issues.push("Keine gültige Lizenz");
  }
  if (row.participantType === "PARTICIPANT" && !row.ageEligible) {
    issues.push("Alter nicht förderfähig");
  }
  return issues;
}

function getRowWarnings(row: EventPersonRow): string[] {
  const warnings = getRowIssues(row);
  if (row.participantType === "PARTICIPANT" && !row.residenceOk) {
    if (row.municipality === "LANDKREIS") {
      warnings.push("Standort außerhalb (Landkreis München · KJR-Antrag möglich)");
    } else if (row.municipality === "STADT_MUENCHEN") {
      warnings.push("Standort außerhalb (Stadt München · MSJ)");
    } else {
      warnings.push("Standort außerhalb des aktuellen Fördergebiets");
    }
  }
  return warnings;
}

export interface PoolPerson {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  zip: string;
  city: string;
  hasEmail: boolean;
  hasLicense: boolean;
  consentMissing: boolean;
}

type Role = "PARTICIPANT" | "SUPERVISOR";
const DND_TYPE = "application/x-zuschuss-participants";

export function AttendanceBoardClient({
  eventId,
  days,
  isLocked,
  rows,
  pool,
  missingSupervisors = 0,
  fundingBodyShortName = "MSJ",
}: {
  eventId: string;
  days: string[];
  isLocked: boolean;
  rows: EventPersonRow[];
  pool: PoolPerson[];
  missingSupervisors?: number;
  fundingBodyShortName?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn" | "err";
    msg: string;
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<Role | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [signQueue, setSignQueue] = useState<EventPersonRow[]>([]);
  const [generatedLinks, setGeneratedLinks] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!showImport && signQueue.length === 0) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (showImport) setShowImport(false);
        if (signQueue.length > 0) {
          setSignQueue([]);
          router.refresh();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showImport, signQueue.length, router]);

  const currentSigKey = rows
    .filter((r) => Boolean(r.signatureHashPreview))
    .map((r) => `${r.participantId}:${r.participantType}`)
    .sort()
    .join("|");
  const hasMissingSignatures = rows.some((r) => !r.signatureHashPreview);

  useEffect(() => {
    if (isLocked || !hasMissingSignatures || signQueue.length > 0) return;
    let active = true;
    const poll = async () => {
      if (!active || document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/events/${eventId}/signatures`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { key?: string };
        if (active && typeof data.key === "string" && data.key !== currentSigKey) {
          router.refresh();
        }
      } catch {
        /* ignore transient network errors */
      }
    };
    const timer = window.setInterval(poll, 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [eventId, isLocked, hasMissingSignatures, signQueue.length, currentSigKey, router]);

  const inEvent = new Set(rows.map((r) => r.participantId));
  const q = query.trim().toLowerCase();
  const filteredPool = pool.filter(
    (p) =>
      !inEvent.has(p.id) &&
      (!q || `${p.firstName} ${p.lastName} ${p.city} ${p.zip}`.toLowerCase().includes(q))
  );

  async function add(ids: string[], role: Role) {
    if (ids.length === 0 || isLocked) return;
    setBusy(true);
    setFeedback(null);
    const res = await addAttendanceBulk({
      eventId,
      participantIds: ids,
      participantType: role,
      date: "ALL",
    });
    setBusy(false);
    if (res.error && !res.added) {
      setFeedback({ type: "err", msg: res.error });
    } else {
      setFeedback({
        type: "ok",
        msg: `${ids.length} Person(en) in die Maßnahme übernommen.${
          res.skipped ? ` (${res.skipped} bereits eingetragen)` : ""
        }`,
      });
      setPicked(new Set());
      router.refresh();
    }
  }

  async function handleRemove(participantId: string) {
    setBusy(true);
    const res = await removeAttendancePerson(eventId, participantId);
    setBusy(false);
    if (res.error) setFeedback({ type: "err", msg: res.error });
    else router.refresh();
  }

  async function handleSendOne(row: EventPersonRow) {
    setBusy(true);
    setFeedback(null);
    const res = await sendSignatureLink(eventId, row.participantId);
    setBusy(false);
    if (!res.signUrl && (res.error || !res.success)) {
      setFeedback({ type: "err", msg: res.error ?? "Link konnte nicht erzeugt werden." });
      return;
    }
    if (res.signUrl) {
      setGeneratedLinks((prev) => ({ ...prev, [row.participantId]: res.signUrl! }));
    }
    if (res.sent) {
      setFeedback({ type: "ok", msg: `Einmal-Link an ${res.email} versendet.` });
      return;
    }
    let copied = false;
    if (res.signUrl && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(res.signUrl);
        copied = true;
      } catch {
        copied = false;
      }
    }
    setFeedback({
      type: copied ? "ok" : "warn",
      msg: copied
        ? `Unterschriften-Link für ${row.firstName} ${row.lastName} in die Zwischenablage kopiert (bereit zum Testen im neuen Tab).`
        : "Unterschriften-Link erzeugt – unten zum Kopieren bereit.",
    });
  }

  async function handleSendAll() {
    setBusy(true);
    setFeedback(null);
    const res = await sendAllSignatureLinks(eventId);
    setBusy(false);
    if (res.error) {
      setFeedback({ type: "err", msg: res.error });
      return;
    }
    if (res.links.length > 0) {
      setGeneratedLinks((prev) => {
        const next = { ...prev };
        for (const l of res.links) next[l.participantId] = l.signUrl;
        return next;
      });
    }
    const sentMail = res.links.filter((l) => l.sent).length;
    setFeedback({
      type: sentMail > 0 ? "ok" : "warn",
      msg:
        sentMail > 0
          ? `${sentMail} Unterschriften-Link(s) per E-Mail versendet${
              res.skippedNoEmail ? ` (${res.skippedNoEmail} ohne E-Mail)` : ""
            }.`
          : `Keine E-Mail versendet: E-Mail-Versand (RESEND_API_KEY oder SMTP_*) ist in .env nicht konfiguriert. ${res.links.length} Einmal-Link(s) wurden unten zum Kopieren erzeugt${
              res.skippedNoEmail ? ` (${res.skippedNoEmail} ohne E-Mail)` : ""
            }.`,
    });
  }

  async function copyLink(participantId: string, url: string) {
    await navigator.clipboard.writeText(url);
    setCopiedId(participantId);
    setTimeout(() => setCopiedId((curr) => (curr === participantId ? null : curr)), 1500);
  }

  function onDragStartPerson(e: React.DragEvent, id: string) {
    const ids = picked.has(id) ? Array.from(picked) : [id];
    e.dataTransfer.setData(DND_TYPE, JSON.stringify(ids));
    e.dataTransfer.setData("text/plain", ids.join(","));
    e.dataTransfer.effectAllowed = "copy";
  }

  function onDropZone(e: React.DragEvent, role: Role) {
    e.preventDefault();
    setDropTarget(null);
    if (isLocked) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setShowImport(true);
      return;
    }
    const raw = e.dataTransfer.getData(DND_TYPE);
    if (!raw) return;
    try {
      void add(JSON.parse(raw) as string[], role);
    } catch {
      /* ignore */
    }
  }

  const unsignedRows = rows.filter((r) => !r.signatureHashPreview);
  const unsignedWithEmail = unsignedRows.filter((r) => Boolean(r.email));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Stammdaten-Pool */}
        {!isLocked && (
          <aside className={`lg:col-span-4 lg:sticky lg:top-20 ${panelClasses} overflow-hidden`}>
            <div className="p-4 border-b border-border space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
                  <Users className="size-4 text-muted" strokeWidth={1.75} />
                  Mitglieder (Stammdaten)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className={buttonClasses("secondary", "text-xs")}
                >
                  <UploadCloud className="size-4" strokeWidth={1.75} />
                  Importieren
                </button>
              </div>
              <div className="relative">
                <Search
                  className="size-4 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, Ort oder PLZ…"
                  className={`${inputClasses} pl-8`}
                />
              </div>
            </div>
            <ul className="divide-y divide-border max-h-[55vh] overflow-y-auto" data-testid="pool-list">
              {filteredPool.length === 0 && (
                <li className="p-4 text-xs text-muted">
                  {pool.length === 0
                    ? "Noch keine Mitglieder – Liste importieren."
                    : "Alle passenden Personen sind bereits eingetragen."}
                </li>
              )}
              {filteredPool.map((p) => (
                <li
                  key={p.id}
                  draggable
                  onDragStart={(e) => onDragStartPerson(e, p.id)}
                  data-testid={`pool-${p.lastName}`}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 cursor-grab active:cursor-grabbing hover:bg-subtle transition-colors duration-150",
                    picked.has(p.id) && "bg-accent-soft"
                  )}
                >
                  <GripVertical className="size-4 text-faint shrink-0" strokeWidth={1.75} />
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={picked.has(p.id)}
                    onChange={(e) =>
                      setPicked((prev) => {
                        const n = new Set(prev);
                        if (e.target.checked) n.add(p.id);
                        else n.delete(p.id);
                        return n;
                      })
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg truncate">
                      {p.lastName}, {p.firstName}
                      {p.hasLicense && (
                        <Award
                          className="inline size-3.5 text-muted ml-1"
                          strokeWidth={1.75}
                        />
                      )}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {p.age} J. · {p.zip} {p.city}
                      {p.consentMissing && (
                        <span className="text-warning"> · Einwilligung offen</span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    title="Zur Maßnahme hinzufügen"
                    onClick={() =>
                      add([p.id], p.hasLicense && p.age >= 16 ? "SUPERVISOR" : "PARTICIPANT")
                    }
                    className={buttonClasses("ghost")}
                  >
                    <Plus className="size-4" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
            {picked.size > 0 && (
              <div className="p-3 border-t border-border flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add(Array.from(picked), "PARTICIPANT")}
                  className={buttonClasses("secondary", "flex-1 text-xs")}
                >
                  {picked.size} als Teilnehmende
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add(Array.from(picked), "SUPERVISOR")}
                  className={buttonClasses("secondary", "flex-1 text-xs")}
                >
                  als Betreuende
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Zusammengefasste Teilnehmerliste mit Drop-Zonen */}
        <section className={`${isLocked ? "lg:col-span-12" : "lg:col-span-8"} space-y-4`}>
          {feedback && (
            <p
              className={cn(
                "text-sm px-3 py-2 rounded-md border",
                feedback.type === "ok"
                  ? "text-success bg-success/10 border-success/25"
                  : feedback.type === "warn"
                  ? "text-warning bg-warning/10 border-warning/25"
                  : "text-danger bg-danger/10 border-danger/25"
              )}
            >
              {feedback.msg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-fg tabular-nums">
                Teilnehmerliste ({rows.length})
              </h3>
              {days.length > 1 && (
                <span className={badgeClasses("neutral", "tabular-nums")}>
                  {days.length} Tage
                </span>
              )}
            </div>
            {unsignedRows.length > 0 && !isLocked && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || unsignedWithEmail.length === 0}
                  onClick={handleSendAll}
                  className={buttonClasses("secondary", "text-xs")}
                >
                  <Mail className="size-4" strokeWidth={1.75} />
                  Links per E-Mail senden ({unsignedWithEmail.length})
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setSignQueue(unsignedRows)}
                  data-testid="start-sign-round"
                  className={buttonClasses("secondary", "text-xs")}
                >
                  <PlayCircle className="size-4" strokeWidth={1.75} />
                  Auf Gerät unterschreiben ({unsignedRows.length})
                </button>
              </div>
            )}
          </div>

          {(["SUPERVISOR", "PARTICIPANT"] as Role[]).map((role) => {
            const list = rows
              .filter((r) => r.participantType === role)
              .sort((a, b) => {
                const aWarn = getRowWarnings(a).length > 0 ? 1 : 0;
                const bWarn = getRowWarnings(b).length > 0 ? 1 : 0;
                if (aWarn !== bWarn) return bWarn - aWarn;
                const aIssues = getRowIssues(a).length;
                const bIssues = getRowIssues(b).length;
                if ((aIssues > 0) !== (bIssues > 0)) return aIssues > 0 ? -1 : 1;
                if (aIssues !== bIssues) return bIssues - aIssues;
                return `${a.lastName} ${a.firstName}`.localeCompare(
                  `${b.lastName} ${b.firstName}`,
                  "de"
                );
              });
            return (
              <div
                key={role}
                onDragOver={(e) => {
                  if (isLocked) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  setDropTarget(role);
                }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={(e) => onDropZone(e, role)}
                data-testid={`dropzone-${role}`}
                className={cn(
                  panelClasses,
                  "overflow-visible transition-colors duration-150",
                  dropTarget === role && "border-accent ring-2 ring-accent/20 bg-accent-soft/40"
                )}
              >
                <div className="px-4 py-3 border-b border-border flex items-center justify-between rounded-t-lg">
                  <span className="text-sm font-semibold text-fg tabular-nums">
                    {role === "SUPERVISOR" ? "Betreuende / Übungsleitende" : "Teilnehmende"} (
                    {list.length})
                    {role === "SUPERVISOR" && missingSupervisors > 0 && (
                      <span className="ml-1.5 text-xs font-medium text-warning">
                        ({missingSupervisors} {missingSupervisors === 1 ? "fehlt" : "fehlen"})
                      </span>
                    )}
                  </span>
                </div>
                {list.length === 0 ? (
                  <div className="p-6 text-xs text-muted rounded-b-lg">
                    {isLocked
                      ? "Keine Einträge."
                      : "Mitglieder aus den Stammdaten oder eine Excel/PDF-Datei hierher ziehen."}
                  </div>
                ) : (
                  <ul className="divide-y divide-border rounded-b-lg">
                    {list.map((row) => {
                      const signUrl = generatedLinks[row.participantId];
                      const warnings = getRowWarnings(row);
                      const subParts: string[] = [];
                      if (row.participantType === "PARTICIPANT" && row.subsidyEligible) {
                        subParts.push(
                          `Förderfähig (${row.totalSubsidyRate.toFixed(2).replace(".", ",")} €)`
                        );
                      } else if (row.participantType === "PARTICIPANT" && !row.residenceOk) {
                        const target =
                          row.municipality === "LANDKREIS"
                            ? "KJR München-Land"
                            : row.municipality === "STADT_MUENCHEN"
                            ? "MSJ"
                            : "anderer Wohnort";
                        subParts.push(`Nicht im ${fundingBodyShortName}-Antrag · ${target}`);
                      }
                      if (row.email) subParts.push(row.email);
                      return (
                        <li
                          key={row.participantId}
                          className="px-4 py-3 space-y-2 hover:bg-subtle last:rounded-b-lg transition-colors duration-150"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-fg">
                                  {row.lastName}, {row.firstName}
                                </span>
                                {warnings.length > 0 && (
                                  <InfoTip
                                    label={`Hinweise bei ${row.firstName} ${row.lastName}`}
                                    title={warnings.length === 1 ? "Hinweis" : "Offene Hinweise"}
                                    tone="warning"
                                    side="top"
                                    trigger={<AlertTriangle className="size-4" strokeWidth={1.75} />}
                                  >
                                    {warnings.length === 1 ? (
                                      <span>{warnings[0]}</span>
                                    ) : (
                                      <ul className="list-disc pl-4 space-y-0.5">
                                        {warnings.map((w) => (
                                          <li key={w}>{w}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </InfoTip>
                                )}
                              </div>
                              {subParts.length > 0 && (
                                <p className="text-xs text-muted mt-0.5 tabular-nums">
                                  {subParts.join(" · ")}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {row.signatureHashPreview ? (
                                <span className={badgeClasses("success")}>
                                  <CheckCircle2 className="size-3.5" strokeWidth={1.75} />
                                  Unterschrieben
                                </span>
                              ) : (
                                <>
                                  {row.email ? (
                                    <span className="relative inline-flex items-center group">
                                      <button
                                        type="button"
                                        disabled={isLocked || busy}
                                        onClick={() => handleSendOne(row)}
                                        aria-label={`Unterschriften-Link per E-Mail an ${row.email} senden`}
                                        className={buttonClasses("ghost", "h-8 w-8 px-0")}
                                      >
                                        <Mail className="size-4" strokeWidth={1.75} />
                                      </button>
                                      <span
                                        role="tooltip"
                                        className="pointer-events-none absolute right-0 bottom-full mb-1.5 z-30 w-56 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity duration-150 whitespace-normal"
                                      >
                                        Unterschriften-Link an {row.email} senden
                                      </span>
                                    </span>
                                  ) : (
                                    <Link
                                      href={`/participants/${row.participantId}`}
                                      aria-label={`Keine E-Mail bei ${row.firstName} ${row.lastName} hinterlegt`}
                                      className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:text-fg hover:bg-subtle transition-colors duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                                    >
                                      <MailX className="size-4" strokeWidth={1.75} />
                                      <span
                                        role="tooltip"
                                        className="pointer-events-none absolute right-0 bottom-full mb-1.5 z-30 w-56 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-visible:opacity-100 group-focus-visible:visible transition-opacity duration-150 whitespace-normal"
                                      >
                                        Keine E-Mail hinterlegt – klicken, um im Profil eine E-Mail zu ergänzen.
                                      </span>
                                    </Link>
                                  )}
                                  <span className="relative inline-flex items-center group">
                                    <button
                                      type="button"
                                      disabled={isLocked || busy}
                                      onClick={() => setSignQueue([row])}
                                      aria-label={`${row.firstName} ${row.lastName} auf Gerät unterschreiben lassen`}
                                      className={buttonClasses(
                                        "ghost",
                                        "h-8 w-8 px-0 text-warning hover:text-warning hover:bg-warning/10"
                                      )}
                                    >
                                      <PenLine className="size-4" strokeWidth={1.75} />
                                    </button>
                                    <span
                                      role="tooltip"
                                      className="pointer-events-none absolute right-0 bottom-full mb-1.5 z-30 w-44 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity duration-150 whitespace-normal"
                                    >
                                      Auf Gerät unterschreiben
                                    </span>
                                  </span>
                                  {!isLocked && (
                                    <span className="relative inline-flex items-center group">
                                      <button
                                        type="button"
                                        onClick={() => handleRemove(row.participantId)}
                                        aria-label={`${row.firstName} ${row.lastName} aus Maßnahme entfernen`}
                                        className={buttonClasses("ghost", "h-8 w-8 px-0 hover:text-danger hover:bg-danger/10")}
                                      >
                                        <Trash2 className="size-4" strokeWidth={1.75} />
                                      </button>
                                      <span
                                        role="tooltip"
                                        className="pointer-events-none absolute right-0 bottom-full mb-1.5 z-30 w-44 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity duration-150 whitespace-normal"
                                      >
                                        Aus Maßnahme entfernen
                                      </span>
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {!row.signatureHashPreview && signUrl && (
                            <div className="flex items-center justify-between gap-2 rounded-md bg-subtle border border-border px-3 py-1.5 text-xs">
                              <a
                                href={signUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-accent hover:underline truncate font-mono"
                              >
                                {signUrl}
                              </a>
                              <button
                                type="button"
                                onClick={() => copyLink(row.participantId, signUrl)}
                                className={buttonClasses("ghost", "text-xs shrink-0")}
                              >
                                {copiedId === row.participantId ? (
                                  <>
                                    <Check className="size-3.5 text-success" strokeWidth={1.75} />{" "}
                                    Kopiert
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3.5" strokeWidth={1.75} /> Kopieren
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Import-Modal */}
      {showImport && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-fg/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowImport(false);
          }}
        >
          <div className="w-full max-w-5xl rounded-lg border border-border bg-surface p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">Mitgliederliste importieren</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                aria-label="Schließen"
                className={buttonClasses("ghost")}
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
            <ImportWizard eventId={eventId} eventDays={days} onClose={() => setShowImport(false)} />
          </div>
        </div>
      )}

      {/* Unterschrift auf Gerät */}
      {signQueue.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-fg/40 p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSignQueue([]);
              router.refresh();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-lg border border-border bg-surface p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-fg">Unterschrift auf Gerät</h3>
                <p className="text-xs text-muted tabular-nums">noch {signQueue.length} offen</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSignQueue([]);
                  router.refresh();
                }}
                aria-label="Schließen"
                className={buttonClasses("ghost")}
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
            <p className="text-xs text-muted bg-subtle border border-border rounded-md p-3 flex gap-2">
              <ShieldCheck className="size-4 text-muted shrink-0" strokeWidth={1.75} />
              <span>
                Mit der Unterschrift bestätigt {signQueue[0]!.firstName} die Teilnahme an der
                Maßnahme. Die Unterschrift wird verschlüsselt gespeichert und nur in den
                Förderantrag eingefügt.
              </span>
            </p>
            <SignatureCanvas
              key={signQueue[0]!.attendanceId}
              attendanceId={signQueue[0]!.attendanceId}
              eventId={eventId}
              participantId={signQueue[0]!.participantId}
              participantName={`${signQueue[0]!.firstName} ${signQueue[0]!.lastName}`}
              eventDate={signQueue[0]!.firstDate}
              onSuccess={() => {
                setTimeout(() => {
                  setSignQueue((prev) => {
                    const rest = prev.slice(1);
                    if (rest.length === 0) router.refresh();
                    return rest;
                  });
                }, 700);
              }}
            />
            {signQueue.length > 1 && (
              <button
                type="button"
                onClick={() => setSignQueue((prev) => [...prev.slice(1), prev[0]!])}
                className={buttonClasses("ghost", "w-full text-xs")}
              >
                Überspringen – nächste Person: {signQueue[1]!.firstName} {signQueue[1]!.lastName}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
