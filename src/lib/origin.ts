// src/lib/origin.ts
import { headers } from "next/headers";

export async function resolveOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto =
      h.get("x-forwarded-proto") ??
      (host?.startsWith("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https");
    if (host) return `${proto}://${host}`;
  } catch {
    // Fallback auf NEXTAUTH_URL
  }
  return process.env.NEXTAUTH_URL ?? "http://localhost:3000";
}
