import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "advisor";
const DAYS = 30;

/** Requests that change something must come from this website's own pages. */
export function fromThisSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = [new URL(request.url).origin, process.env.SITE_URL?.trim()].filter(Boolean);
  return allowed.some((site) => { try { return new URL(site!).origin === origin; } catch { return false; } });
}

/** A small JSON body, or null. */
export async function readJson(request: Request, most = 8000): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const text = await request.text();
  if (text.length > most) return null;
  try { return JSON.parse(text); } catch { return null; }
}

/**
 * A one-way fingerprint of the visitor's network address, used only for rate limits.
 * The address itself is never stored.
 */
export function visitorHash(request: Request, secret: string) {
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHmac("sha256", secret).update(`advisor:${address}`).digest("hex");
}

const isId = (value: string | undefined): value is string => !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

/** The visitor's conversation, from a cookie that page scripts cannot read. */
export async function conversationId() {
  const value = (await cookies()).get(COOKIE)?.value;
  return isId(value) ? value : null;
}

export async function rememberConversation(id: string) {
  (await cookies()).set(COOKIE, id, {
    httpOnly: true, sameSite: "strict", secure: !(process.env.SITE_URL ?? "").startsWith("http://"), // plain http only on this computer
    path: "/api/advisor", maxAge: DAYS * 86400,
  });
}

export async function forgetConversation() {
  (await cookies()).delete({ name: COOKIE, path: "/api/advisor" });
}

export const noStore = { "Cache-Control": "no-store" };
export const answer = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: noStore });
