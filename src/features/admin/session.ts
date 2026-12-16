import "server-only";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { Rpc } from "@/features/properties/database-repository";
import { sessionClient, type SessionClient } from "@/lib/supabase/session";
import { AdminError, adminMessage } from "./errors";
import { adminStore, type Admin, type AdminStore } from "./store";

export { AdminError };

export function adminRpc(client: SessionClient): Rpc {
  return async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) {
      console.error(`Admin database error in ${name}: ${error.code ?? "unknown"}`);
      throw new AdminError(adminMessage(error));
    }
    return data;
  };
}

type Session =
  | { stage: "not-configured" }
  | { stage: "signed-out"; client: SessionClient }
  | { stage: "no-access"; client: SessionClient; email: string }
  | { stage: "setup-mfa" | "verify-mfa"; client: SessionClient; admin: Admin; email: string }
  | { stage: "ready"; client: SessionClient; admin: Admin; email: string; store: AdminStore };

/**
 * Who is signed in, checked once per request. The login token is verified (getClaims checks its signature),
 * the admin record must be active, and the second login factor must have been used this session.
 */
export const adminSession = cache(async (): Promise<Session> => {
  // Always decided at visit time. Without this, a page built while no database was configured would be stored
  // as a permanent redirect.
  await connection();
  const client = await sessionClient();
  if (!client) return { stage: "not-configured" };
  const { data } = await client.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return { stage: "signed-out", client };
  const email = String(claims.email ?? "");
  const store = adminStore(adminRpc(client));
  const admin = await store.me();
  if (!admin) return { stage: "no-access", client, email };
  if (claims.aal !== "aal2") {
    const { data: factors } = await client.auth.mfa.listFactors();
    return { stage: factors?.totp.length ? "verify-mfa" : "setup-mfa", client, admin, email };
  }
  return { stage: "ready", client, admin, email, store };
});

const nextStep = { "not-configured": "/admin/sign-in", "signed-out": "/admin/sign-in", "no-access": "/admin/sign-in",
  "setup-mfa": "/admin/security", "verify-mfa": "/admin/verify" } as const;

/** Call at the top of every dashboard page and action. Sends anyone not fully signed in to the right step. */
export async function requireAdmin(options: { owner?: boolean } = {}) {
  const session = await adminSession();
  if (session.stage !== "ready") redirect(nextStep[session.stage]);
  if (options.owner && session.admin.role !== "owner") notFound();
  return session;
}

/** For server actions: the result a form shows. Redirects pass through; admin problems become a message. */
export type ActionResult = { error?: string; done?: string; errors?: Record<string, string>; values?: Record<string, string> } | undefined;

/** What was typed, so a form that failed its checks can be shown again without losing anything. Passwords are never returned. */
export const typed = async (form: FormData) =>
  Object.fromEntries([...form.entries()].filter(([name, value]) => typeof value === "string" && !name.startsWith("$") && !/password|confirm/.test(name))) as Record<string, string>;

export async function attempt(work: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    const result = (await work()) ?? undefined;
    refresh(); // show the change: the page is drawn again from the database
    return result;
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    throw error;
  }
}
