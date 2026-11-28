// src/lib/crypto/fieldEncryption.ts
// AES-256-GCM Feldverschlüsselung für besonders schützenswerte Daten
// (Unterschriftsbilder). DSGVO Art. 32: Verschlüsselung personenbezogener Daten.
//
// Format: "v1:<iv b64>:<authTag b64>:<ciphertext b64>"

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function getKey(): Buffer {
  const secret =
    process.env.DATA_ENCRYPTION_KEY ??
    process.env.AUTH_SECRET ??
    process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error(
      "DATA_ENCRYPTION_KEY (oder AUTH_SECRET) muss gesetzt sein, um Unterschriften zu verschlüsseln."
    );
  }
  return createHash("sha256").update(`zuschuss-field-key|${secret}`).digest();
}

export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(":");
}

export function decryptField(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const [version, ivB64, tagB64, dataB64] = payload.split(":");
  if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

/** Validiert ein PNG-Data-URL einer Unterschrift (Größenlimit gegen Missbrauch). */
export function isValidSignaturePng(dataUrl: string | undefined | null): dataUrl is string {
  if (!dataUrl) return false;
  if (!dataUrl.startsWith("data:image/png;base64,")) return false;
  return dataUrl.length < 400_000;
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
