import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryFrame } from "@/components/admin/entry-frame";
import { NewPasswordForm } from "@/components/admin/entry-forms";
import { sessionClient } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Choose a password" };

/** Reached from an invitation or reset email, which signs the person in for this one step. */
export default async function SetPasswordPage() {
  const client = await sessionClient();
  const claims = client && (await client.auth.getClaims()).data?.claims;
  if (!claims) redirect("/admin/sign-in");
  return (
    <EntryFrame title="Choose a password" intro={<p>For {String(claims.email ?? "your login")}.</p>}>
      <NewPasswordForm />
    </EntryFrame>
  );
}
