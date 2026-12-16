"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionClient } from "@/lib/supabase/session";
import { parseNewPassword } from "./forms";
import { allowAttempt } from "./logins";
import { adminSession, type ActionResult } from "./session";
import { siteAddress } from "./site-address";

const code = (form: FormData) => String(form.get("code") ?? "").replace(/\s+/g, "");
const badCode = { error: "That code did not work. Codes change every 30 seconds: enter the one showing now." };
const tooMany = { error: "Too many attempts. Wait 15 minutes, then try again." };

export async function signIn(_: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase(), password = String(form.get("password") ?? "");
  const values = { email };
  if (!z.email().safeParse(email).success) return { error: "Enter your email address.", values };
  if (!password) return { error: "Enter your password.", values };
  const client = await sessionClient();
  if (!client) return { error: "The dashboard is not connected to a database yet.", values };
  if (!(await allowAttempt("sign_in", email))) return { ...tooMany, values };
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    // The same message whether the email exists or not, so the form cannot be used to discover admins.
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes, then try again.", values };
    return { error: "That email and password do not match a dashboard login.", values };
  }
  redirect("/admin");
}

export async function signOut() {
  const client = await sessionClient();
  await client?.auth.signOut({ scope: "local" });
  redirect("/admin/sign-in");
}

export type Enrolment = { factorId: string; qrCode: string; secret: string } | { error: string } | undefined;

/** Starts linking an authenticator app. Any unfinished earlier attempt is removed first. */
export async function startAuthenticatorSetup(): Promise<Enrolment> {
  const session = await adminSession();
  if (session.stage !== "setup-mfa") redirect("/admin");
  const { client } = session;
  const { data: factors } = await client.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status !== "verified") await client.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app", issuer: "Ahmadi Property" });
  if (error || !data || data.type !== "totp") return { error: "The authenticator set-up could not start. Please try again." };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function finishAuthenticatorSetup(_: ActionResult, form: FormData): Promise<ActionResult> {
  const session = await adminSession();
  if (session.stage !== "setup-mfa") redirect("/admin");
  const factorId = String(form.get("factorId") ?? "");
  if (!/^\d{6}$/.test(code(form))) return { error: "Enter the 6-digit code from your authenticator app." };
  if (!(await allowAttempt("code", session.email))) return tooMany;
  const { error } = await session.client.auth.mfa.challengeAndVerify({ factorId, code: code(form) });
  if (error) return badCode;
  redirect("/admin");
}

export async function verifyAuthenticator(_: ActionResult, form: FormData): Promise<ActionResult> {
  const session = await adminSession();
  if (session.stage !== "verify-mfa") redirect("/admin");
  if (!/^\d{6}$/.test(code(form))) return { error: "Enter the 6-digit code from your authenticator app." };
  const { data: factors } = await session.client.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (!factor) redirect("/admin/security");
  if (!(await allowAttempt("code", session.email))) return tooMany;
  const { error } = await session.client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code(form) });
  if (error) return error.status === 429 ? { error: "Too many attempts. Wait a few minutes, then try again." } : badCode;
  redirect(form.get("next") === "password" ? "/admin/set-password" : "/admin");
}

/** Always answers the same way, so it cannot reveal which emails have logins. */
export async function requestPasswordReset(_: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Enter your email address.", values: { email } };
  const client = await sessionClient();
  if (!client) return { error: "The dashboard is not connected to a database yet." };
  if (!(await allowAttempt("reset", email))) return { error: "Too many requests. Wait an hour, then try again.", values: { email } };
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${await siteAddress()}/admin/auth/confirm` });
  if (error?.status === 429) return { error: "Too many requests. Wait a few minutes, then try again.", values: { email } };
  return { done: "If that email has a dashboard login, a link to choose a new password is on its way. It works once and expires within an hour." };
}

export async function setPassword(_: ActionResult, form: FormData): Promise<ActionResult> {
  const client = await sessionClient();
  const claims = client && (await client.auth.getClaims()).data?.claims;
  if (!client || !claims) redirect("/admin/sign-in");
  const parsed = parseNewPassword(form);
  if (!parsed.ok) return { error: Object.values(parsed.errors)[0] };
  // With an authenticator linked, Supabase requires its code in this session before the password can change.
  if (claims.aal !== "aal2") {
    const { data: factors } = await client.auth.mfa.listFactors();
    if (factors?.totp.length) redirect("/admin/verify?next=password");
  }
  const { error } = await client.auth.updateUser({ password: parsed.value });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password you have not used for this login before." };
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Choose something less predictable." };
    return { error: "The password could not be changed. Please try again." };
  }
  redirect("/admin");
}
