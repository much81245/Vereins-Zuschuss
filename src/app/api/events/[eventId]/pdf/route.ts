// src/app/api/events/[eventId]/pdf/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { loadEventBundle } from "@/lib/events/eventData";
import { buildEventPdf, type PdfScope } from "@/lib/pdf/buildEventPdf";
import { writeAudit } from "@/lib/audit";

const VALID_SCOPES = new Set<PdfScope>(["ALL", "MSJ", "KJR", "OTHER"]);

export async function GET(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const session = await auth();
  if (!session?.user?.clubId) {
    return NextResponse.json({ error: "Nicht authentifiziert" }, { status: 401 });
  }

  const { eventId } = await context.params;
  const bundle = await loadEventBundle(eventId, session.user.clubId);
  if (!bundle) {
    return NextResponse.json({ error: "Maßnahme nicht gefunden" }, { status: 404 });
  }

  const url = new URL(request.url);
  const rawScope = url.searchParams.get("scope")?.toUpperCase() as PdfScope | undefined;
  // Standard-Filter: nur zum Förderträger passende Teilnehmende (für alle: "ALL" oder ?scope=ALL)
  const defaultScope: PdfScope =
    bundle.event.fundingBody === "MSJ" || bundle.event.fundingBody === "KJR"
      ? bundle.event.fundingBody
      : "ALL";
  const scope: PdfScope = rawScope && VALID_SCOPES.has(rawScope) ? rawScope : defaultScope;

  const pdfBytes = await buildEventPdf(bundle, session.user.clubId, scope);

  if (!bundle.event.isLocked) {
    await db.orm.public.Event.where({ id: eventId }).update({ pdfExportedAt: new Date() });
  }
  await writeAudit({
    clubId: session.user.clubId,
    userId: session.user.id,
    action: "PDF_EXPORT",
    entity: "Event",
    entityId: eventId,
  });

  const inline = url.searchParams.get("inline") === "1";
  const safeTitle = bundle.event.title.replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileTag = scope === "ALL" ? bundle.event.fundingBody : scope;
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="Zuschussantrag_${fileTag}_${safeTitle}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
