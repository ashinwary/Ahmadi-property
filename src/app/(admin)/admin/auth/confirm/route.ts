import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { sessionClient } from "@/lib/supabase/session";

/**
 * Where invitation and password-reset emails lead. The one-time code in the link is exchanged for a session,
 * then the admin chooses a password. The email templates must link here (see supabase/README.md).
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash") ?? "";
  const type = request.nextUrl.searchParams.get("type") ?? "";
  const client = await sessionClient();
  const allowed: EmailOtpType[] = ["invite", "recovery"];
  let signedIn = false;
  if (client && /^[\w-]{10,200}$/.test(tokenHash) && allowed.includes(type as EmailOtpType)) {
    const { error } = await client.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
    signedIn = !error;
  }
  // redirect() keeps the session cookies set above; a hand-made redirect response would drop them.
  redirect(signedIn ? "/admin/set-password" : "/admin/sign-in?link=expired");
}
