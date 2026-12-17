import { createHmac, randomBytes } from "node:crypto";

/** Authenticator codes (RFC 6238: 30-second steps, 6 digits, SHA-1), as phone apps produce them. For tests only. */
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newSecret() {
  return [...randomBytes(20)].map((byte) => alphabet[byte % 32]).join("");
}

function decode(secret: string) {
  let bits = "";
  for (const char of secret.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, at = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hash = createHmac("sha1", decode(secret)).update(counter).digest();
  const offset = hash[hash.length - 1]! & 0xf;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Accepts the current code or the one either side of it, as Supabase does for clock drift. */
export const codeMatches = (secret: string, code: string, at = Date.now()) =>
  [-30_000, 0, 30_000].some((drift) => totp(secret, at + drift) === code);
