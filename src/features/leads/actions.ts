"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { confirmSubscription, isCode, subscribe, unsubscribeAddress, type SubscribeOutcome } from "@/features/consent/newsletter";
import { deliverAlerts } from "@/features/notifications/alerts";
import { secretDatabaseEnv } from "@/lib/env";
import { secretDatabase } from "@/lib/supabase/secret";
import { hashSecret, visitorFingerprint } from "@/lib/visitor";
import { consultationForm, contactForm, fieldErrors, newsletterForm } from "./forms";
import { contactFormConsent } from "./wording";

type Values = Record<string, string>;
export type ContactState = {
  status: "idle" | "received" | "invalid" | "unavailable" | "too_many_requests" | "home_unavailable" | "failed";
  errors?: Record<string, string>; values?: Values; newsletter?: SubscribeOutcome;
};
export type NewsletterState = { status: "idle" | "invalid" | SubscribeOutcome; errors?: Record<string, string>; values?: Values };
export type LinkState = { status: "idle" | "done" | "invalid" | "failed" };

const textValues = (data: FormData): Values =>
  Object.fromEntries([...data.entries()].filter(([key, value]) => typeof value === "string" && !key.startsWith("$") && key !== "website").map(([key, value]) => [key, value as string]));

/** Lead capture needs the database and the hashing secret. Email is optional: alerts wait until it is set. */
function connection() {
  try { secretDatabaseEnv(); } catch { return null; }
  return hashSecret();
}

/** The contact form. The lead, its consent and the agent's alert are saved together before any email is tried. */
export async function sendContact(_: ContactState, data: FormData): Promise<ContactState> {
  const values = textValues(data);
  // A field people cannot see. Automated senders fill it in; they are told it worked and nothing is saved.
  if (String(data.get("website") ?? "") !== "") return { status: "received" };
  const parsed = contactForm.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues), values };
  const secret = connection();
  if (!secret) return { status: "unavailable", values };
  const form = parsed.data;
  const visitor = visitorFingerprint(await headers(), secret, "forms");
  const { error } = await secretDatabase().rpc("lead_submit", {
    visitor_hash: visitor, consent: contactFormConsent,
    lead: { fullName: form.fullName, email: form.email, phone: form.phone, topic: form.topic, homeSlug: form.homeSlug, preferredTimes: form.preferredTimes, message: form.message },
  });
  if (error) {
    const reason = /advisor:([a-z_]+)/.exec(error.message)?.[1];
    if (reason === "too_many_requests") return { status: "too_many_requests", values };
    if (reason === "listing_unavailable") return { status: "home_unavailable", values };
    console.error(`Lead database error: ${error.code ?? "unknown"}`);
    return { status: "failed", values };
  }
  after(() => deliverAlerts(5));
  const newsletter = form.marketing ? await subscribe(form.email, visitor, "contact_form") : undefined;
  return { status: "received", newsletter };
}

/** The consultation form. Like the contact form, it is a request: the agent confirms a time. */
export async function sendConsultation(_: ContactState, data: FormData): Promise<ContactState> {
  const values = textValues(data);
  if (String(data.get("website") ?? "") !== "") return { status: "received" };
  const parsed = consultationForm.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues), values };
  const secret = connection();
  if (!secret) return { status: "unavailable", values };
  const form = parsed.data;
  const visitor = visitorFingerprint(await headers(), secret, "forms");
  const { error } = await secretDatabase().rpc("lead_submit", {
    visitor_hash: visitor, consent: contactFormConsent,
    lead: { fullName: form.fullName, email: form.email, phone: form.phone, topic: "consultation", about: form.about, homeSlug: "", preferredTimes: form.preferredTimes, message: form.message },
  });
  if (error) {
    if (/advisor:too_many_requests/.test(error.message)) return { status: "too_many_requests", values };
    console.error(`Lead database error: ${error.code ?? "unknown"}`);
    return { status: "failed", values };
  }
  after(() => deliverAlerts(5));
  const newsletter = form.marketing ? await subscribe(form.email, visitor, "contact_form") : undefined;
  return { status: "received", newsletter };
}

export async function joinNewsletter(_: NewsletterState, data: FormData): Promise<NewsletterState> {
  const values = textValues(data);
  if (String(data.get("website") ?? "") !== "") return { status: "check_email" };
  const parsed = newsletterForm.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues), values };
  const secret = connection();
  if (!secret) return { status: "unavailable", values };
  const outcome = await subscribe(parsed.data.email, visitorFingerprint(await headers(), secret, "forms"), "website_form");
  return outcome === "check_email" ? { status: outcome } : { status: outcome, values };
}

/** Pressed on the page the confirmation link opens. A button, so email scanners that open links confirm nothing. */
export async function confirmNewsletter(_: LinkState, data: FormData): Promise<LinkState> {
  const code = data.get("code");
  if (!isCode(code) || !connection()) return { status: "invalid" };
  try { return { status: (await confirmSubscription(code)) ? "done" : "invalid" }; } catch { return { status: "failed" }; }
}

export async function leaveNewsletter(_: LinkState, data: FormData): Promise<LinkState> {
  const code = data.get("code");
  if (!isCode(code) || !connection()) return { status: "invalid" };
  try { return { status: (await unsubscribeAddress(code)) ? "done" : "invalid" }; } catch { return { status: "failed" }; }
}
