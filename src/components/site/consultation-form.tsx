"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { ConsentField, SelectField, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { sendConsultation } from "@/features/leads/actions";
import { consultationTopics, type ConsultationTopic } from "@/features/leads/topics";
import { contactFormConsent, marketingConsent } from "@/features/leads/wording";
import { newsletterNotes, problems } from "./contact-form";

/** A request for a consultation. Nothing is booked until the agent confirms a time. Works without JavaScript. */
export function ConsultationForm({ about = "unsure" }: { about?: ConsultationTopic }) {
  const [state, action, pending] = useActionState(sendConsultation, { status: "idle" });
  const value = (name: string) => state.values?.[name];
  const error = (name: string) => state.errors?.[name];

  if (state.status === "received") {
    return (
      <div className="flex flex-col gap-4">
        <Notice kind="success" title="Your consultation request was received">
          The agent will contact you to agree a time. Nothing is booked until then.
        </Notice>
        {state.newsletter && <p>{newsletterNotes[state.newsletter]}</p>}
      </div>
    );
  }

  const problem = problems[state.status];
  return (
    <form action={action} className="flex flex-col gap-5" aria-label="Request a consultation" noValidate>
      {problem && <Notice kind={state.status === "unavailable" ? "info" : "error"} title={problem.title}>{problem.text}</Notice>}
      <TextField label="Full name" name="fullName" autoComplete="name" maxLength={120} required defaultValue={value("fullName")} error={error("fullName")} />
      <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={value("email")} error={error("email")} />
      <TextField label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={30} optional defaultValue={value("phone")} error={error("phone")} />
      <SelectField label="What is it about?" name="about" defaultValue={value("about") ?? about} error={error("about")}>
        {(Object.keys(consultationTopics) as ConsultationTopic[]).map((key) => <option key={key} value={key}>{consultationTopics[key]}</option>)}
      </SelectField>
      <TextField label="Days and times that suit you" name="preferredTimes" maxLength={300} required help="For example weekday evenings, or Saturday morning at the house" defaultValue={value("preferredTimes")} error={error("preferredTimes")} />
      <TextArea label="Anything the agent should know first" name="message" rows={5} maxLength={4000} optional defaultValue={value("message")} error={error("message")} />
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>Leave this empty <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <ConsentField name="marketing">{marketingConsent.wording} (optional)</ConsentField>
      <p className="text-small text-slate">{contactFormConsent.wording}</p>
      <div><Button type="submit" disabled={pending}>{pending ? "Sending…" : "Request a consultation"}</Button></div>
    </form>
  );
}
