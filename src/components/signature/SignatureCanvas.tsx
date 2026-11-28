// src/components/signature/SignatureCanvas.tsx
"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { getStroke } from "perfect-freehand";
import { CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import type { Stroke, StrokePoint, SignatureResult } from "@/types/signature.types";
import { recordSignature } from "@/actions/signature.actions";

interface Props {
  attendanceId: string;
  eventId: string;
  participantId: string;
  participantName: string;
  eventDate: string;
  onSuccess?: (result: SignatureResult) => void;
}

export function SignatureCanvas({
  attendanceId,
  eventId,
  participantId,
  participantName,
  eventDate,
  onSuccess,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<StrokePoint[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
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

  const getPoint = (
    e: React.TouchEvent | React.MouseEvent,
    canvas: HTMLCanvasElement
  ): StrokePoint => {
    const rect = canvas.getBoundingClientRect();
    const isTouch = "touches" in e;
    const clientX = isTouch
      ? e.touches[0]!.clientX
      : (e as React.MouseEvent).clientX;
    const clientY = isTouch
      ? e.touches[0]!.clientY
      : (e as React.MouseEvent).clientY;
    const touchForce = isTouch
      ? (e.touches[0] as (React.Touch & { force?: number }) | undefined)?.force
      : undefined;
    const pressure = touchForce !== undefined ? touchForce || 0.5 : 0.5;

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      pressure,
      timestamp: performance.now(),
    };
  };

  const drawStrokes = useCallback(
    (allStrokes: StrokePoint[][], canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = window.devicePixelRatio ?? 1;
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.fillStyle = "#0f172a";

      for (const strokePoints of allStrokes) {
        const outlinePoints = getStroke(
          strokePoints.map((p) => [p.x, p.y, p.pressure]),
          { size: 4, thinning: 0.5, smoothing: 0.5, streamline: 0.5 }
        );
        if (outlinePoints.length < 2) continue;

        const path = new Path2D();
        path.moveTo(outlinePoints[0]![0]!, outlinePoints[0]![1]!);
        for (const [x, y] of outlinePoints.slice(1)) {
          path.lineTo(x!, y!);
        }
        path.closePath();
        ctx.fill(path);
      }
    },
    []
  );

  const handleStart = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      strokeStartTime.current = performance.now();
      setIsDrawing(true);
      const point = getPoint(e, canvas);
      setCurrentStroke([point]);
    },
    []
  );

  const handleMove = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      e.preventDefault();
      if (!isDrawing) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const point = getPoint(e, canvas);
      setCurrentStroke((prev) => {
        const updated = [...prev, point];
        drawStrokes([...strokes.map((s) => s.points), updated], canvas);
        return updated;
      });
    },
    [isDrawing, strokes, drawStrokes]
  );

  const handleEnd = useCallback(() => {
    if (!isDrawing || currentStroke.length < 2) {
      setIsDrawing(false);
      return;
    }

    const duration = performance.now() - strokeStartTime.current;
    const distances = currentStroke.slice(1).map((p, i) => {
      const prev = currentStroke[i]!;
      return Math.hypot(p.x - prev.x, p.y - prev.y);
    });
    const totalDist = distances.reduce((a, b) => a + b, 0);
    const avgSpeed = duration > 0 ? totalDist / duration : 0;

    const newStroke: Stroke = {
      points: currentStroke,
      duration,
      avgSpeed,
    };

    setStrokes((prev) => [...prev, newStroke]);
    setCurrentStroke([]);
    setIsDrawing(false);
  }, [isDrawing, currentStroke]);

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio ?? 1;
    ctx?.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    setStrokes([]);
    setResult(null);
  };

  const handleSubmit = async () => {
    if (strokes.length === 0) return;
    setIsPending(true);

    const res = await recordSignature({
      attendanceId,
      eventId,
      participantId,
      eventDate,
      strokes,
      clientTimestamp: Date.now(),
      deviceHint: `${navigator.platform} ${navigator.userAgent.slice(0, 50)}`,
    });

    setResult(res);
    setIsPending(false);
    if (res.success) onSuccess?.(res);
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
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">
          Unterschrift von: <strong className="text-slate-900">{participantName}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
          Nur Hash (kein PNG)
        </span>
      </div>

      <div className="relative border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          className="w-full touch-none cursor-crosshair"
          style={{ height: "180px" }}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
        />
        {strokes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-slate-400 text-sm">
              Hier mit Finger oder Stift unterschreiben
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
          {isPending ? "Hash wird erzeugt…" : "Unterschrift bestätigen"}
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
