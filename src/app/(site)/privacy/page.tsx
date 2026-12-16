import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, Section } from "@/components/site/policy-page";
import { identity } from "@/config/identity";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What this website collects, why, who processes it, how long it is kept, and how to see, correct or delete it.",
  alternates: { canonical: "/privacy" },
};

const kept: [string, string][] = [
  ["Contact, consultation and viewing requests", "24 months after the last contact with you"],
  ["A chat with Ahmadi AI that did not lead to a request", "30 days"],
  ["A chat that led to a request you confirmed", "12 months, with the request"],
  ["Newsletter address", "Until you unsubscribe. After that, only the address and the date, so we never email you again"],
  ["Newsletter sign-ups never confirmed", "30 days"],
  ["Records of what you agreed to", "As long as the information they relate to"],
  ["Counters used to stop abuse (no address or message)", "2 days"],
];

const providers: [string, string, string][] = [
  ["Supabase", "Stores everything listed on this page", "Canada"],
  ["Vercel", "Runs the website. Sees requests as they pass, and keeps short technical logs", "Canada for the website's server code; its network is worldwide"],
  ["Anthropic", "Processes chat messages to write Ahmadi AI's replies. Only if you use the chat", "May be outside Canada"],
  ["Resend", "Sends the confirmation email for the newsletter, and the agent's alert that a request arrived", "May be outside Canada"],
];

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy policy" intro={`How ${identity.brandFull} handles personal information on this website, in plain language.`}>
      <Section title="Who is responsible">
        <p>
          {identity.agentName}, {identity.agentTitle}, {identity.brokerageName}, {identity.address}. For any privacy
          question or request, email {identity.email} or call {identity.phone}.
        </p>
      </Section>

      <Section title="What we collect, and why">
        <ul>
          <li><strong>When you send a message, ask for a viewing or ask for a consultation:</strong> your name, email, phone number if you give it, how you would like to be contacted, what you wrote and the times that suit you. Used only to reply to that request.</li>
          <li><strong>When you message us on WhatsApp:</strong> the website only opens WhatsApp; it does not see or store the conversation. WhatsApp, a Meta company, carries the message under its own terms and privacy policy. We use what you send only to reply, and we never add you to a WhatsApp broadcast list or send you marketing on WhatsApp without your consent.</li>
          <li><strong>When you chat with Ahmadi AI:</strong> your messages and its replies, so the conversation can continue and problems can be fixed. Do not share sensitive information in the chat. Nothing you type there becomes a request until you check and confirm it on a separate form. When you confirm one, a short summary of the conversation, written by Ahmadi AI, is saved with it for the agent.</li>
          <li><strong>When you sign up for the newsletter:</strong> your email address and a record of the wording you agreed to and when. Nothing is sent, apart from a confirmation email, until you confirm.</li>
          <li><strong>Saved homes</strong> stay in your own browser. To show their current details, the site is told which homes they are, and stores nothing.</li>
          <li><strong>Your network address</strong> is turned into a one-way code to limit how often forms and the chat can be used, which stops abuse. The address itself is not stored.</li>
        </ul>
        <p>We never ask for government identification, banking details, or information about protected characteristics such as race, religion, family status or disability.</p>
        <p>Sending a message does not sign you up for the newsletter. The newsletter is a separate choice, never ticked for you.</p>
      </Section>

      <Section title="Cookies and tracking">
        <p>
          This website uses no advertising or analytics cookies and does not track you across other websites. It sets
          a cookie only when one is needed for something you asked for: to keep your chat with Ahmadi AI going, and to
          keep staff signed in to the dashboard.
        </p>
      </Section>

      <Section title="Who processes it for us">
        <p>These companies process information on our behalf, only for the purposes below. We do not sell or rent personal information.</p>
        <div className="overflow-x-auto">
          <table>
            <thead><tr><th scope="col">Company</th><th scope="col">What it does</th><th scope="col">Where</th></tr></thead>
            <tbody>{providers.map(([name, what, where]) => <tr key={name}><th scope="row">{name}</th><td>{what}</td><td>{where}</td></tr>)}</tbody>
          </table>
        </div>
        <p>Information processed outside Canada is subject to the laws of that country, including lawful access by its authorities.</p>
        <p>The email alert the agent receives says only that a request arrived and links to the dashboard. Your contact details and message stay in the dashboard, behind a sign-in with a second step.</p>
      </Section>

      <Section title="How long we keep it">
        <div className="overflow-x-auto">
          <table>
            <thead><tr><th scope="col">Information</th><th scope="col">Kept for</th></tr></thead>
            <tbody>{kept.map(([what, how]) => <tr key={what}><th scope="row">{what}</th><td>{how}</td></tr>)}</tbody>
          </table>
        </div>
        <p>After these periods the information is deleted automatically. The brokerage may have to keep some records longer by law; if so, only for that purpose.</p>
      </Section>

      <Section title="Your choices">
        <ul>
          <li><strong>See, correct or delete</strong> what we hold about you: email {identity.email}. We may ask you to confirm who you are first, and will reply within 30 days.</li>
          <li><strong>Unsubscribe</strong> from the newsletter with the link in any newsletter email. It works at once, with no sign-in.</li>
          <li><strong>Delete a chat</strong> with the Delete button in the chat panel. A request you already confirmed stays with the agent until you ask us to delete it.</li>
          <li><strong>Withdraw consent</strong> at any time, by email. We will tell you if that stops us helping with something.</li>
        </ul>
        <p>
          If you are not satisfied with our answer, you can complain to the{" "}
          <a className="text-link" href="https://www.priv.gc.ca/en/report-a-concern/" rel="noopener noreferrer">Office of the Privacy Commissioner of Canada</a>.
        </p>
      </Section>

      <Section title="How it is protected">
        <p>
          Information is sent over encrypted connections and stored in a database that only the website&apos;s server
          and signed-in staff can reach. Every staff login needs a password and an authenticator app, and staff
          actions are recorded. If a breach ever creates a real risk of significant harm, we will tell you and the
          Privacy Commissioner, as the law requires.
        </p>
      </Section>

      <Section title="Changes">
        <p>When this policy changes, the version above changes with it. For a question about it, see the <Link className="text-link" href="/contact">contact page</Link>.</p>
      </Section>
    </PolicyPage>
  );
}
