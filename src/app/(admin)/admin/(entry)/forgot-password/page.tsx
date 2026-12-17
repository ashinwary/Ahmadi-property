import type { Metadata } from "next";
import Link from "next/link";
import { EntryFrame } from "@/components/admin/entry-frame";
import { ForgotPasswordForm } from "@/components/admin/entry-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <EntryFrame title="Reset your password" intro="Enter your dashboard email. We will send a link to choose a new password.">
      <ForgotPasswordForm />
      <Link href="/admin/sign-in" className="text-link mt-8 inline-block">Back to sign in</Link>
    </EntryFrame>
  );
}
