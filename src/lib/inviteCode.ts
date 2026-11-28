// src/lib/inviteCode.ts
import { randomInt } from "crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** z. B. "TSV-7K2P9Q" – leicht diktierbar, ohne verwechselbare Zeichen */
export function generateInviteCode(prefix = "ZV"): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${code}`;
}
