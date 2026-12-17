import "server-only";
import { secretDatabase } from "@/lib/supabase/secret";
import { AdminError } from "./errors";

/**
 * Login accounts, which only the secret key can manage. Callers must already have confirmed that the signed-in
 * admin is the owner with a second login factor (requireAdmin({ owner: true })), because this key bypasses the
 * database's own checks.
 */

export async function inviteLogin(email: string, redirectTo: string) {
  const { data, error } = await secretDatabase().auth.admin.inviteUserByEmail(email, { redirectTo });
  if (error || !data.user) {
    console.error(`Login invitation failed: ${error?.status ?? ""} ${error?.code ?? ""}`);
    throw new AdminError(error?.code === "email_exists"
      ? "That email address already has a login. Ask Claude or a developer to link it." : "The invitation could not be sent. Please try again.");
  }
  return data.user.id;
}

/** Removes an invitation whose admin record could not be saved, so no orphan login is left behind. */
export async function removeLogin(userId: string) {
  const { error } = await secretDatabase().auth.admin.deleteUser(userId);
  if (error) console.error(`Login removal failed: ${error.status ?? ""} ${error.code ?? ""}`);
}

/**
 * Blocks or restores a login. A blocked login cannot sign in or renew its session; the database already refuses
 * an inactive admin, so access ends at once.
 */
export async function setLoginBlocked(userId: string, blocked: boolean) {
  const { error } = await secretDatabase().auth.admin.updateUserById(userId, { ban_duration: blocked ? "876000h" : "none" });
  if (error) {
    console.error(`Login block change failed: ${error.status ?? ""} ${error.code ?? ""}`);
    throw new AdminError("The admin record was changed, but their login could not be updated. Please try again.");
  }
}

/**
 * Counts one dashboard sign-in, authenticator code or password-reset attempt, per visitor and per login, and says
 * whether it may go ahead. Refuses when the limits are not configured, rather than allowing unlimited guesses.
 */
export async function allowAttempt(action: "sign_in" | "code" | "reset", account: string) {
  const { headers } = await import("next/headers");
  const { createHmac } = await import("node:crypto");
  const { hashSecret, visitorFingerprint } = await import("@/lib/visitor");
  const secret = hashSecret();
  if (!secret) return false;
  const { error, data } = await secretDatabase().rpc("auth_attempt", {
    visitor_hash: visitorFingerprint(await headers(), secret, "dashboard"),
    account_hash: createHmac("sha256", secret).update(`dashboard-account:${account.toLowerCase()}`).digest("hex"),
    action,
  });
  if (error) { console.error(`Sign-in limit error: ${error.code ?? "unknown"}`); return false; }
  return data === true;
}
