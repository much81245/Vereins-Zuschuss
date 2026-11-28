// src/lib/guidelines/crawler.ts
// Richtlinien-Monitor: ruft die Quellseiten der Förderträger (Bayern) ab, extrahiert
// förderrelevante Textstellen und Beträge und erkennt Änderungen per SHA-256.
// Höflicher Crawler: robots.txt wird beachtet, 1 Anfrage je Quelle, Timeout 10 s.

import { createHash } from "crypto";
import { db } from "@/lib/prisma";
import { FUNDING_PROGRAMS } from "@/lib/subsidy/programs";

const USER_AGENT = "VereinsZuschussBot/1.0 (Richtlinien-Monitor; +https://github.com/)";
const KEYWORDS =
  /(zuschuss|zuschüsse|förder|teilnehm|übernachtung|juleica|übungsleit|betreu|frist|antrag|tagessatz|euro|€|richtlinie|maßnahme)/i;

export interface CrawlResult {
  url: string;
  programKey: string;
  status: "unchanged" | "changed" | "new" | "error" | "blocked";
  message: string;
  amounts: string[];
  snippets: string[];
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&euro;/g, "€")
    .replace(/&auml;/g, "ä")
    .replace(/&ouml;/g, "ö")
    .replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

export function extractFacts(text: string): { amounts: string[]; snippets: string[] } {
  const amounts = Array.from(
    new Set(text.match(/\b\d{1,4}(?:[.,]\d{2})?\s?(?:€|EUR|Euro)\b/g) ?? [])
  ).slice(0, 20);
  const snippets = text
    .split("\n")
    .filter((l) => l.length > 25 && l.length < 400 && KEYWORDS.test(l))
    .slice(0, 12);
  return { amounts, snippets };
}

async function allowedByRobots(url: URL): Promise<boolean> {
  try {
    const res = await fetch(`${url.origin}/robots.txt`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return true;
    const txt = await res.text();
    let applies = false;
    for (const raw of txt.split(/\r?\n/)) {
      const line = raw.split("#")[0]!.trim();
      const [k, ...rest] = line.split(":");
      const v = rest.join(":").trim();
      if (/^user-agent$/i.test(k ?? "")) applies = v === "*" || /vereinszuschuss/i.test(v);
      else if (applies && /^disallow$/i.test(k ?? "") && v && url.pathname.startsWith(v)) return false;
    }
    return true;
  } catch {
    return true;
  }
}

async function crawlOne(programKey: string, title: string, url: string): Promise<CrawlResult> {
  const existing = await db.orm.public.GuidelineSource.where({ url }).first();
  const now = new Date();
  const base = { url, programKey, amounts: [] as string[], snippets: [] as string[] };

  const save = async (data: {
    lastStatus: string;
    contentHash?: string | null;
    changedAt?: Date | null;
    extractedFacts?: string | null;
    excerpt?: string | null;
  }) => {
    if (existing) {
      await db.orm.public.GuidelineSource.where({ id: existing.id }).update({ lastCheckedAt: now, title, ...data });
    } else {
      await db.orm.public.GuidelineSource.create({ programKey, url, title, lastCheckedAt: now, ...data });
    }
  };

  const parsedUrl = new URL(url);
  if (!(await allowedByRobots(parsedUrl))) {
    await save({ lastStatus: "blocked" });
    return { ...base, status: "blocked", message: "robots.txt verbietet den Abruf." };
  }

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(10000),
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = htmlToText(await res.text());
    const facts = extractFacts(text);
    const hash = createHash("sha256").update(text).digest("hex");
    const changed = existing?.contentHash && existing.contentHash !== hash;
    const status: CrawlResult["status"] = !existing?.contentHash ? "new" : changed ? "changed" : "unchanged";
    await save({
      lastStatus: status,
      contentHash: hash,
      changedAt: changed || !existing?.contentHash ? now : existing?.changedAt ?? null,
      extractedFacts: JSON.stringify(facts),
      excerpt: facts.snippets.slice(0, 6).join("\n"),
    });
    return {
      ...base,
      ...facts,
      status,
      message:
        status === "changed"
          ? "Inhalt hat sich seit der letzten Prüfung geändert – Regelwerk bitte prüfen!"
          : status === "new"
          ? "Erstmals erfasst."
          : "Keine Änderung.",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await save({ lastStatus: "error" });
    return { ...base, status: "error", message: `Abruf fehlgeschlagen: ${msg}` };
  }
}

export async function crawlAllGuidelines(): Promise<CrawlResult[]> {
  const jobs = Object.values(FUNDING_PROGRAMS).flatMap((p) =>
    p.sources.map((s) => crawlOne(p.key, s.title, s.url))
  );
  return Promise.all(jobs);
}
