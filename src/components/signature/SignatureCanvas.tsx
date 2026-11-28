// src/components/signature/SignatureCanvas.tsx
"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { getStroke } from "perfect-freehand";
import { CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import type { Stroke, StrokePoint, SignatureResult } from "@/types/signature.types";
import { recordSignature } from "@/actions/signature.actions";
import { buttonClasses } from "@/components/ui/primitives";

const INK = "#0b1f4d";

function strokePath(points: StrokePoint[], size = 4): Path2D | null {
  const outline = getStroke(
    points.map((p) => [p.x, p.y, p.pressure]),
    { size, thinning: 0.5, smoothing: 0.5, streamline: 0.5 }
  );
  if (outline.length < 2) return null;
  const path = new Path2D();
  path.moveTo(outline[0]![0]!, outline[0]![1]!);
  for (const [x, y] of outline.slice(1)) path.lineTo(x!, y!);
  path.closePath();
  return path;
}

/**
 * Rendert die Striche zugeschnitten auf ein transparentes PNG
 * (wird verschlüsselt gespeichert und in das Antragsformular eingesetzt).
 */
export function strokesToPng(strokes: Stroke[]): string | undefined {
  const pts = strokes.flatMap((s) => s.points);
  if (pts.length === 0) return undefined;
  const pad = 4;
  const minX = Math.min(...pts.map((p) => p.x)) - pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const maxX = Math.max(...pts.map((p) => p.x)) + pad;
  const maxY = Math.max(...pts.map((p) => p.y)) + pad;
  const w = Math.max(20, maxX - minX);
  const h = Math.max(20, maxY - minY);
  const scale = Math.min(3, Math.max(1.5, 600 / w));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);
  ctx.fillStyle = INK;
  for (const s of strokes) {
    const path = strokePath(s.points, 6.5);
    if (path) ctx.fill(path);
  }
  return canvas.toDataURL("image/png");
}

interface BaseProps {
  participantName: string;
  /** Hinweistext oben rechts */
  badge?: string;
}

interface AttendanceProps extends BaseProps {
  mode?: "attendance";
  attendanceId: string;
  eventId: string;
  participantId: string;
  eventDate: string;
  onSuccess?: (result: SignatureResult) => void;
}

interface CaptureProps extends BaseProps {
  mode: "capture";
  /** liefert Striche + PNG an den Aufrufer (z. B. Antragsteller-Unterschrift) */
  onCapture: (data: { strokes: Stroke[]; imageDataUrl: string }) => void;
  submitLabel?: string;
}

interface RemoteProps extends BaseProps {
  mode: "remote";
  onRemoteSubmit: (data: {
    strokes: Stroke[];
    clientTimestamp: number;
    deviceHint: string;
    imageDataUrl?: string;
  }) => Promise<SignatureResult>;
  onSuccess?: (result: SignatureResult) => void;
}

type Props = AttendanceProps | CaptureProps | RemoteProps;

export function SignatureCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const strokesRef = useRef<Stroke[]>([]);
  const canvasSizeRef = useRef<{ width: number; height: number } | null>(null);
  const currentStroke = useRef<StrokePoint[]>([]);
  const isDrawing = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<SignatureResult | null>(null);
  const strokeStartTime = useRef<number>(0);

  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);

  const redraw = useCallback((all: StrokePoint[][]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio ?? 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = INK;
    for (const pts of all) {
      const path = strokePath(pts, 4.5);
      if (path) ctx.fill(path);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function syncSize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const prev = canvasSizeRef.current;
      let nextStrokes = strokesRef.current;

      if (
        prev &&
        prev.width > 0 &&
        prev.height > 0 &&
        (Math.abs(prev.width - rect.width) > 1 || Math.abs(prev.height - rect.height) > 1) &&
        nextStrokes.length > 0
      ) {
        const sx = rect.width / prev.width;
        const sy = rect.height / prev.height;
        nextStrokes = nextStrokes.map((s) => ({
          ...s,
          points: s.points.map((pt) => ({ ...pt, x: pt.x * sx, y: pt.y * sy })),
        }));
        strokesRef.current = nextStrokes;
        setStrokes(nextStrokes);
      }

      const dpr = window.devicePixelRatio ?? 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvasSizeRef.current = { width: rect.width, height: rect.height };
      redraw(nextStrokes.map((s) => s.points));
    }

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    window.addEventListener("orientationchange", syncSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("orientationchange", syncSize);
    };
  }, [redraw]);

  const pointFrom = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.5,
      timestamp: performance.now(),
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    strokeStartTime.current = performance.now();
    isDrawing.current = true;
    currentStroke.current = [pointFrom(e)];
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    e.preventDefault();
    currentStroke.current.push(pointFrom(e));
    redraw([...strokes.map((s) => s.points), currentStroke.current]);
  };

  const handleUp = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    const pts = currentStroke.current;
    currentStroke.current = [];
    if (pts.length < 2) return;
    const duration = performance.now() - strokeStartTime.current;
    let dist = 0;
    for (let i = 1; i < pts.length; i++) {
      dist += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    }
    setStrokes((prev) => [
      ...prev,
      { points: pts, duration, avgSpeed: duration > 0 ? dist / duration : 0 },
    ]);
  };

  const handleClear = () => {
    redraw([]);
    setStrokes([]);
    setResult(null);
  };

  const handleSubmit = async () => {
    if (strokes.length === 0) return;
    const imageDataUrl = strokesToPng(strokes);
    const deviceHint = `${navigator.platform} ${navigator.userAgent.slice(0, 50)}`.slice(0, 100);

    if (props.mode === "capture") {
      if (imageDataUrl) props.onCapture({ strokes, imageDataUrl });
      return;
    }

    setIsPending(true);
    const res =
      props.mode === "remote"
        ? await props.onRemoteSubmit({
            strokes,
            clientTimestamp: Date.now(),
            deviceHint,
            imageDataUrl,
          })
        : await recordSignature({
            attendanceId: props.attendanceId,
            eventId: props.eventId,
            participantId: props.participantId,
            eventDate: props.eventDate,
            strokes,
            clientTimestamp: Date.now(),
            deviceHint,
            imageDataUrl,
          });
    setResult(res);
    setIsPending(false);
    if (res.success) props.onSuccess?.(res);
  };

  if (result?.success) {
    return (
      <div className="flex flex-col items-center gap-2 p-6 bg-success/10 rounded-lg border border-success/30 text-center">
        <CheckCircle2 className="size-6 text-success" strokeWidth={1.75} />
        <p className="text-sm font-semibold text-fg">Unterschrift gesichert</p>
        <p className="text-xs text-muted">
          SHA-256 Hash:{" "}
          <code className="font-mono bg-surface border border-border px-2 py-0.5 rounded-sm text-fg">
            {result.hashPreview}…
          </code>
        </p>
        <p className="text-xs text-muted tabular-nums">{result.signedAt}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted">
          Unterschrift von: <strong className="font-semibold text-fg">{props.participantName}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-muted text-right">
          <ShieldCheck className="size-3.5 text-muted shrink-0" strokeWidth={1.75} />
          {props.badge ?? "Hash-Kette + verschlüsselt"}
        </span>
      </div>

      {/* Weißer Schreibbereich für dunkle Tinte (#0b1f4d) in Hell- und Dunkelmodus */}
      <div className="relative border border-dashed border-border-strong rounded-lg overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          data-testid="signature-canvas"
          className="w-full h-36 sm:h-44 touch-none cursor-crosshair block"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onPointerLeave={handleUp}
        />
        <div className="absolute left-6 right-6 bottom-6 border-b border-border-strong pointer-events-none" />
        {strokes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none gap-1">
            <span className="text-faint text-sm">
              Hier mit Finger, Stift oder Maus unterschreiben
            </span>
            <span className="text-faint text-xs sm:hidden">
              Tipp: Handy für eine breite Unterschrift gerne quer drehen
            </span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleClear}
          disabled={isPending}
          className={buttonClasses("secondary")}
        >
          <RotateCcw className="size-4" strokeWidth={1.75} />
          Löschen
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={strokes.length === 0 || isPending}
          className={buttonClasses("primary", "flex-1")}
        >
          {isPending
            ? "Wird gesichert…"
            : props.mode === "capture"
            ? props.submitLabel ?? "Unterschrift übernehmen"
            : "Unterschrift bestätigen"}
        </button>
      </div>

      {result?.error && (
        <p className="text-sm text-danger bg-danger/10 px-3 py-2 rounded-md border border-danger/25">
          {result.error}
        </p>
      )}
    </div>
  );
}
