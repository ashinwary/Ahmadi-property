"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import {
  finishAuthenticatorSetup, requestPasswordReset, setPassword, signIn, startAuthenticatorSetup, verifyAuthenticator,
  type Enrolment,
} from "@/features/admin/auth-actions";
import { Outcome, Submit } from "./form-bits";

export function SignInForm() {
  const [result, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Outcome result={result} />
      <TextField label="Email" name="email" type="email" autoComplete="username" required defaultValue={result?.values?.email} />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      <Submit busy="Signing in…">Sign in</Submit>
      <Link href="/admin/forgot-password" className="text-link self-start">Forgot your password?</Link>
    </form>
  );
}

function CodeField() {
  return (
    <TextField label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*"
      maxLength={7} required className="max-w-[12rem] font-medium tracking-[0.2em]" />
  );
}

export function VerifyForm({ next }: { next?: string }) {
  const [result, action] = useActionState(verifyAuthenticator, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Outcome result={result} />
      {next && <input type="hidden" name="next" value={next} />}
      <CodeField />
      <Submit busy="Checking…">Continue</Submit>
    </form>
  );
}

export function AuthenticatorSetup() {
  const [enrolment, setEnrolment] = useState<Enrolment>();
  const [starting, start] = useTransition();
  const [result, action] = useActionState(finishAuthenticatorSetup, undefined);
  if (!enrolment || "error" in enrolment) {
    return (
      <div className="flex flex-col gap-5">
        {enrolment && <Notice kind="error" title={enrolment.error} />}
        <Button onClick={() => start(async () => setEnrolment(await startAuthenticatorSetup()))} disabled={starting} className="self-start">
          {starting ? "Preparing…" : "Set up authenticator app"}
        </Button>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <ol className="flex list-decimal flex-col gap-5 pl-5">
        <li>
          Open your authenticator app and scan this code.
          {/* Supabase returns the code as a self-contained SVG picture; nothing is loaded from elsewhere. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrolment.qrCode} alt="Set-up code for your authenticator app" width={196} height={196} className="mt-3 border border-grey bg-white p-2" />
          <details className="mt-3">
            <summary className="cursor-pointer text-link">Cannot scan? Enter a key instead</summary>
            <p className="mt-2 break-all font-medium text-navy" aria-label="Set-up key">{enrolment.secret}</p>
          </details>
        </li>
        <li>Enter the 6-digit code the app now shows for Ahmadi Property.</li>
      </ol>
      <Outcome result={result} />
      <input type="hidden" name="factorId" value={enrolment.factorId} />
      <CodeField />
      <Submit busy="Checking…">Finish set-up</Submit>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [result, action] = useActionState(requestPasswordReset, undefined);
  if (result?.done) return <Notice kind="success" title="Check your email">{result.done}</Notice>;
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Outcome result={result} />
      <TextField label="Email" name="email" type="email" autoComplete="username" required defaultValue={result?.values?.email} />
      <Submit busy="Sending…">Send reset link</Submit>
    </form>
  );
}

export function NewPasswordForm() {
  const [result, action] = useActionState(setPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Outcome result={result} />
      <TextField label="New password" name="password" type="password" autoComplete="new-password" required minLength={12}
        help="At least 12 characters. A short phrase of unrelated words is strong and easy to remember." />
      <TextField label="Confirm the new password" name="confirm" type="password" autoComplete="new-password" required />
      <Submit busy="Saving…">Save password</Submit>
    </form>
  );
}
