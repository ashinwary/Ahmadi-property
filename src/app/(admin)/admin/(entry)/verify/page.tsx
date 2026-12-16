import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EntryFrame } from "@/components/admin/entry-frame";
import { VerifyForm } from "@/components/admin/entry-forms";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/admin/auth-actions";
import { adminSession } from "@/features/admin/session";

export const metadata: Metadata = { title: "Enter your code" };

export default async function VerifyPage({ searchParams }: PageProps<"/admin/verify">) {
  const session = await adminSession();
  if (session.stage !== "verify-mfa") redirect(session.stage === "ready" ? "/admin" : "/admin/sign-in");
  const { next } = await searchParams;
  return (
    <EntryFrame title="Enter your code" intro="Open your authenticator app and enter the 6-digit code for Ahmadi Property.">
      <VerifyForm next={next === "password" ? "password" : undefined} />
      <form action={signOut} className="mt-8"><Button type="submit" look="outline">Sign out</Button></form>
    </EntryFrame>
  );
}
