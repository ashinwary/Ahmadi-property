"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { ConsentField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { joinNewsletter } from "@/features/leads/actions";
import { marketingConsent } from "@/features/leads/wording";

const problems = {
  unavailable: { title: "Newsletter sign-up is not connected yet", text: "Nothing was sent or saved." },
  too_many_requests: { title: "Too many sign-ups from this connection", text: "Please wait an hour and try again." },
  failed: { title: "The confirmation email could not be sent", text: "You were not subscribed. Please try again later." },
};

/** Double opt-in: nothing is sent except the confirmation email until the visitor opens its link. */
export function NewsletterForm() {
  const [state, action, pending] = useActionState(joinNewsletter, { status: "idle" });
  if (state.status === "check_email") {
    return <Notice kind="success" title="Check your email">If this address is not already subscribed, we have sent a link to confirm it. Nothing else is sent until you do.</Notice>;
  }
  const problem = state.status in problems ? problems[state.status as keyof typeof problems] : null;
  return (
    <form action={action} className="flex flex-col gap-4" aria-label="Newsletter" noValidate>
      {problem && <Notice kind={state.status === "unavailable" ? "info" : "error"} title={problem.title}>{problem.text}</Notice>}
      <TextField label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <ConsentField name="consent" required aria-invalid={state.errors?.consent ? true : undefined}>{marketingConsent.wording}</ConsentField>
      {state.errors?.consent && <p className="text-small font-medium text-error">{state.errors.consent}</p>}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>Leave this empty <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div><Button type="submit" look="outline" disabled={pending}>{pending ? "Signing up…" : "Sign up for the newsletter"}</Button></div>
    </form>
  );
}
