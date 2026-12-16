"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConsentField, SelectField, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { sendContact, type ContactState } from "@/features/leads/actions";
import { topics, type Topic } from "@/features/leads/topics";
import { contactFormConsent, marketingConsent } from "@/features/leads/wording";

export type AboutHome = { slug: string; title: string; place: string };

export const problems: Partial<Record<ContactState["status"], { title: string; text: string }>> = {
  invalid: { title: "Some details need attention", text: "Check the fields marked below." },
  unavailable: { title: "This form is not connected yet", text: "Nothing was sent or saved. Please use the phone number or email address on this page." },
  too_many_requests: { title: "Too many messages from this connection", text: "Please wait an hour and try again, or use the phone number on this page." },
  home_unavailable: { title: "This home is no longer available", text: "Nothing was sent. You can still send a general message." },
  failed: { title: "The message could not be sent", text: "Nothing was saved. Please try again, or use the phone number on this page." },
};

export const newsletterNotes = {
  check_email: "For the newsletter, open the confirmation link we emailed you. Nothing is sent until you do.",
  unavailable: "Newsletter sign-up is not available yet, so you were not subscribed.",
  too_many_requests: "Too many newsletter requests from this connection, so you were not subscribed. Please try again later.",
  failed: "The newsletter confirmation email could not be sent, so you were not subscribed. You can sign up again from the homepage.",
};

/** Works without JavaScript: the form posts to the server, which checks everything again. */
export function ContactForm({ home, topic: first = "general" }: { home?: AboutHome; topic?: Topic }) {
  const [state, action, pending] = useActionState(sendContact, { status: "idle" });
  const [topic, setTopic] = useState<Topic>(first);
  // Topics about one home only make sense when a home was chosen.
  const choices = (Object.keys(topics) as Topic[]).filter((key) => home || (key !== "viewing" && key !== "property"));
  const viewing = topic === "viewing";
  const value = (name: string) => state.values?.[name];
  const error = (name: string) => state.errors?.[name];

  if (state.status === "received") {
    return (
      <div className="flex flex-col gap-4">
        <Notice kind="success" title={viewing ? "Your viewing request was received" : "Your message was received"}>
          {viewing ? "The agent will contact you to agree a time. Nothing is booked until then." : "The agent will reply to you by email, or by phone if you gave a number."}
        </Notice>
        {state.newsletter && <p>{newsletterNotes[state.newsletter]}</p>}
      </div>
    );
  }

  const problem = problems[state.status];
  return (
    <form action={action} className="flex flex-col gap-5" aria-label="Send a message" noValidate>
      {problem && <Notice kind={state.status === "unavailable" ? "info" : "error"} title={problem.title}>{problem.text}</Notice>}
      {home && (
        <div className="border-l-2 border-navy pl-4">
          <p className="text-small text-slate">About this home</p>
          <p className="font-medium text-navy"><Link href={`/properties/${home.slug}`} className="hover:underline">{home.title}</Link>, {home.place}</p>
          <input type="hidden" name="homeSlug" value={home.slug} />
        </div>
      )}
      <TextField label="Full name" name="fullName" autoComplete="name" maxLength={120} required defaultValue={value("fullName")} error={error("fullName")} />
      <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={value("email")} error={error("email")} />
      <TextField label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={30} optional defaultValue={value("phone")} error={error("phone")} />
      <SelectField label="What is it about?" name="topic" value={topic} onChange={(event) => setTopic(event.target.value as Topic)} error={error("topic")}>
        {choices.map((key) => <option key={key} value={key}>{topics[key]}</option>)}
      </SelectField>
      {viewing && <TextField label="Days and times that suit you" name="preferredTimes" maxLength={300} optional help="For example weekday evenings or Saturday morning" defaultValue={value("preferredTimes")} error={error("preferredTimes")} />}
      <TextArea label="Message" name="message" rows={viewing ? 4 : 6} maxLength={4000} required={!viewing} optional={viewing} defaultValue={value("message")} error={error("message")} />
      {viewing && <p className="text-small text-slate">A viewing is arranged only when the agent confirms a time with you.</p>}
      {/* Hidden from people and screen readers. Automated senders fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>Leave this empty <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <ConsentField name="marketing">{marketingConsent.wording} (optional)</ConsentField>
      <p className="text-small text-slate">{contactFormConsent.wording}</p>
      <div><Button type="submit" disabled={pending}>{pending ? "Sending…" : viewing ? "Send viewing request" : "Send message"}</Button></div>
    </form>
  );
}
