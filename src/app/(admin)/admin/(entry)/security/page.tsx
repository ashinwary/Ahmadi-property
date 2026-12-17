import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryFrame } from "@/components/admin/entry-frame";
import { AuthenticatorSetup } from "@/components/admin/entry-forms";
import { adminSession } from "@/features/admin/session";

export const metadata: Metadata = { title: "Set up your authenticator app" };

export default async function SecurityPage() {
  const session = await adminSession();
  if (session.stage !== "setup-mfa") redirect(session.stage === "ready" ? "/admin" : "/admin/sign-in");
  return (
    <EntryFrame title="Set up your authenticator app"
      intro={<p>The dashboard holds clients&rsquo; contact details, so every sign-in needs a code from an app on your phone as well as your password. Any authenticator app works, such as Google Authenticator, Microsoft Authenticator or 1Password.</p>}>
      <AuthenticatorSetup />
    </EntryFrame>
  );
}
