import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, Section } from "@/components/site/policy-page";
import { identity } from "@/config/identity";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using this website: listing information, the AI assistant, guides and links.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage title="Terms of use" intro={`The terms for using the ${identity.brandFull} website. By using it, you agree to them.`}>
      <Section title="Who runs this website">
        <p>{identity.agentName}, {identity.agentTitle}, {identity.brokerageName}, {identity.address}. Contact: {identity.email}, {identity.phone}.</p>
      </Section>

      <Section title="Listings">
        <p>
          Each listing shows the brokerage that lists it. Details come from that listing and can change or contain
          errors: check anything that matters to you, such as size, taxes, fees or boundaries, before relying on it.
          A home shown as for sale may already have an accepted offer. No price shown is an appraisal.
        </p>
      </Section>

      <Section title="Guides and community pages">
        <p>
          The buying, selling and community guides are general information, with sources given for facts. They are not
          legal, tax, mortgage, inspection or financial advice. Ask a qualified professional about your own situation.
        </p>
      </Section>

      <Section title="Ahmadi AI">
        <p>
          Ahmadi AI is an automated assistant, not a licensed professional. It can be wrong, and its answers are not
          advice. It searches only the listings on this website. It cannot book anything: a viewing or consultation is
          arranged only when the agent confirms it with you. The <Link className="text-link" href="/privacy">privacy policy</Link> explains how chats are handled.
        </p>
      </Section>

      <Section title="Working with the agent">
        <p>
          Using this website, sending a message or chatting does not make you a client, and creates no agreement for
          real estate services. That happens only through a written agreement with the brokerage, which explains whom
          the agent represents.
        </p>
      </Section>

      <Section title="Fair use">
        <ul>
          <li>Do not copy listings, photographs or guides in bulk, or use automated tools to collect them.</li>
          <li>Do not try to get around the limits on forms and the chat, or to make Ahmadi AI do something it is not meant to.</li>
          <li>Do not send anything unlawful, abusive or misleading.</li>
        </ul>
      </Section>

      <Section title="Photographs and content">
        <p>Listing photographs belong to their owners and are shown with permission. The rest of the website&apos;s text and design belong to {identity.brandFull}.</p>
      </Section>

      <Section title="Links to other websites">
        <p>Sources and services we link to are run by others. We are not responsible for their content or how they handle information.</p>
      </Section>

      <Section title="Limits">
        <p>
          The website is provided as it is, and may sometimes be unavailable. To the extent the law allows, we are not
          responsible for losses from relying on information on it without checking it.
        </p>
      </Section>

      <Section title="Law and changes">
        <p>These terms are governed by the laws of Ontario and of Canada that apply there. When they change, the version above changes with them.</p>
      </Section>
    </PolicyPage>
  );
}
