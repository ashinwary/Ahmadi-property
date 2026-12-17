import "server-only";
import { createHmac } from "node:crypto";

/**
 * A one-way fingerprint of the visitor's network address, used only for rate limits. The address itself is never
 * stored. The secret (HASH_SECRET) stops anyone holding the database from working the address back out.
 */
export function visitorFingerprint(headers: Headers, secret: string, purpose: string) {
  const address = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHmac("sha256", secret).update(`${purpose}:${address}`).digest("hex");
}

/** HASH_SECRET, or null when it is missing or too short to be safe. */
export function hashSecret(env: Record<string, string | undefined> = process.env) {
  const secret = env.HASH_SECRET?.trim() ?? "";
  return secret.length >= 32 ? secret : null;
}
