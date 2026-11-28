// src/components/signature/SignatureCanvas.tsx
"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { getStroke } from "perfect-freehand";
import { CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import type { Stroke, StrokePoint, SignatureResult } from "@/types/signature.types";
import { recordSignature } from "@/actions/signature.actions";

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
  const pad = 8;
  const minX = Math.min(...pts.map((p) => p.x)) - pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const maxX = Math.max(...pts.map((p) => p.x)) + pad;
  const maxY = Math.max(...pts.map((p) => p.y)) + pad;
  const w = Math.max(20, maxX - minX);
  const h = Math.max(20, maxY - minY);
  const scale = Math.min(2, 600 / w);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);
  ctx.fillStyle = INK;
  for (const s of strokes) {
    const path = strokePath(s.points, 4.5);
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

type Props = AttendanceProps | CaptureProps;

export function SignatureCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const currentStroke = useRef<StrokePoint[]>([]);
  const isDrawing = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<SignatureResult | null>(null);
  const strokeStartTime = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio ?? 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
  }, []);

  const redraw = useCallback((all: StrokePoint[][]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio ?? 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = INK;
    for (const pts of all) {
      const path = strokePath(pts);
      if (path) ctx.fill(path);
    }
  }, []);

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

    if (props.mode === "capture") {
      if (imageDataUrl) props.onCapture({ strokes, imageDataUrl });
      return;
    }

    setIsPending(true);
    const res = await recordSignature({
      attendanceId: props.attendanceId,
      eventId: props.eventId,
      participantId: props.participantId,
      eventDate: props.eventDate,
      strokes,
      clientTimestamp: Date.now(),
      deviceHint: `${navigator.platform} ${navigator.userAgent.slice(0, 50)}`.slice(0, 100),
      imageDataUrl,
    });
    setResult(res);
    setIsPending(false);
    if (res.success) props.onSuccess?.(res);
  };

  if (result?.success) {
    return (
      <div className="flex flex-col items-center gap-2 p-6 bg-green-50 rounded-2xl border border-green-200 text-center">
        <CheckCircle2 className="h-8 w-8 text-green-600" />
        <p className="font-semibold text-green-900">Unterschrift gesichert</p>
        <p className="text-xs text-green-700">
          SHA-256 Hash:{" "}
          <code className="font-mono bg-green-100 px-2 py-0.5 rounded">
            {result.hashPreview}…
          </code>
        </p>
        <p className="text-[11px] text-green-600">{result.signedAt}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-slate-700">
          Unterschrift von: <strong className="text-slate-900">{props.participantName}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500 text-right">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
          {props.badge ?? "Hash-Kette + verschlüsselt"}
        </span>
      </div>

      <div className="relative border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          data-testid="signature-canvas"
          className="w-full touch-none cursor-crosshair"
          style={{ height: "180px" }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onPointerLeave={handleUp}
        />
        <div className="absolute left-6 right-6 bottom-8 border-b border-slate-300 pointer-events-none" />
        {strokes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-slate-400 text-sm">
              Hier mit Finger, Stift oder Maus unterschreiben
            </span>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleClear}
          disabled={isPending}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Löschen
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={strokes.length === 0 || isPending}
          className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending
            ? "Wird gesichert…"
            : props.mode === "capture"
            ? props.submitLabel ?? "Unterschrift übernehmen"
            : "Unterschrift bestätigen"}
        </button>
      </div>

      {result?.error && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl border border-red-200">
          {result.error}
        </p>
      )}
    </div>
  );
}
