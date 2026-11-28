// scripts/lib/signaturePng.ts
// Erzeugt für Demo-Daten eine handschriftlich wirkende Unterschrift als PNG
// (reiner Node-Rasterizer, ohne Canvas-Abhängigkeit).

import { deflateSync } from "zlib";
import type { Stroke } from "../../src/types/signature.types";

function crc32(buf: Buffer): number {
  let c: number;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]!) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Erzeugt pseudo-handschriftliche Striche aus einem Namen */
export function fakeStrokes(name: string): Stroke[] {
  const rnd = seeded([...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const strokes: Stroke[] = [];
  const letters = name.replace(/[^A-Za-zÄÖÜäöüß ]/g, "").slice(0, 14);
  let x = 10;
  let t = 0;
  for (const word of letters.split(" ")) {
    const pts = [];
    const len = 6 + word.length * 4;
    for (let i = 0; i < len; i++) {
      const up = i === 0 ? -18 : Math.sin(i * (0.9 + rnd() * 0.5)) * (10 + rnd() * 8);
      pts.push({ x: x + i * (3.2 + rnd()), y: 40 + up + (rnd() - 0.5) * 4, pressure: 0.5, timestamp: (t += 12) });
    }
    x = pts[pts.length - 1]!.x + 14;
    strokes.push({ points: pts, duration: len * 12, avgSpeed: 0.35 });
  }
  // Unterstrich
  strokes.push({
    points: [
      { x: 12, y: 62, pressure: 0.5, timestamp: (t += 20) },
      { x: x * 0.6, y: 60 + rnd() * 3, pressure: 0.5, timestamp: (t += 60) },
      { x: x - 10, y: 58, pressure: 0.5, timestamp: (t += 60) },
    ],
    duration: 120,
    avgSpeed: 0.8,
  });
  return strokes;
}

/** Rastert die Striche in ein transparentes PNG (data URL) */
export function strokesToPngDataUrl(strokes: Stroke[]): string {
  const pts = strokes.flatMap((s) => s.points);
  const minX = Math.min(...pts.map((p) => p.x)) - 6;
  const minY = Math.min(...pts.map((p) => p.y)) - 6;
  const scale = 2;
  const w = Math.ceil((Math.max(...pts.map((p) => p.x)) - minX + 6) * scale);
  const h = Math.ceil((Math.max(...pts.map((p) => p.y)) - minY + 6) * scale);
  const px = new Uint8Array(w * h * 4);
  const r = 2.4;
  const plot = (cx: number, cy: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const X = Math.round(cx + dx);
        const Y = Math.round(cy + dy);
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const i = (Y * w + X) * 4;
        px[i] = 11;
        px[i + 1] = 31;
        px[i + 2] = 77;
        px[i + 3] = 255;
      }
  };
  for (const s of strokes) {
    for (let i = 1; i < s.points.length; i++) {
      const a = s.points[i - 1]!;
      const b = s.points[i]!;
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * scale);
      for (let k = 0; k <= steps; k++) {
        const tt = steps === 0 ? 0 : k / steps;
        plot((a.x + (b.x - a.x) * tt - minX) * scale, (a.y + (b.y - a.y) * tt - minY) * scale);
      }
    }
  }
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString("base64")}`;
}
