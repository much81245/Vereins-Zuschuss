// src/actions/guideline.actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { crawlAllGuidelines, type CrawlResult } from "@/lib/guidelines/crawler";
import { writeAudit } from "@/lib/audit";

export async function checkGuidelines(): Promise<{ error?: string; results?: CrawlResult[] }> {
  const session = await auth();
  if (!session?.user?.clubId) return { error: "Nicht authentifiziert." };
  const results = await crawlAllGuidelines();
  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "GUIDELINES_CHECKED",
    entity: "GuidelineSource",
    details: results.map((r) => `${r.programKey}:${r.status}`).join(", "),
  });
  revalidatePath("/guide");
  return { results };
}
