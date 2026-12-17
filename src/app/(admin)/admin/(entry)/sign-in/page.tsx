import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryFrame } from "@/components/admin/entry-frame";
import { SignInForm } from "@/components/admin/entry-forms";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { signOut } from "@/features/admin/auth-actions";
import { adminSession } from "@/features/admin/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  const session = await adminSession();
  if (session.stage === "ready") redirect("/admin");
  if (session.stage === "setup-mfa") redirect("/admin/security");
  if (session.stage === "verify-mfa") redirect("/admin/verify");
  const { link } = await searchParams;

  if (session.stage === "not-configured") {
    return (
      <EntryFrame title="Sign in to the dashboard">
        <Notice kind="info" title="The dashboard is not connected yet">
          It needs the business&rsquo;s Supabase project. The set-up steps are in supabase/README.md.
        </Notice>
      </EntryFrame>
    );
  }
  if (session.stage === "no-access") {
    return (
      <EntryFrame title="No dashboard access">
        <p>You are signed in as {session.email}, but this login is not an active admin. Ask the owner if you need access.</p>
        <form action={signOut} className="mt-6"><Button type="submit" look="outline">Sign out</Button></form>
      </EntryFrame>
    );
  }
  return (
    <EntryFrame title="Sign in to the dashboard" intro="For the agent and their team. You will also need your authenticator app.">
      {link === "expired" && (
        <div className="mb-6">
          <Notice kind="error" title="That link has expired or was already used">Ask for a new one with Forgot your password.</Notice>
        </div>
      )}
      <SignInForm />
    </EntryFrame>
  );
}
