import type { Metadata } from "next";
import { ContactDetails } from "@/components/site/contact-details";
import { WhatsAppButton } from "@/components/site/whatsapp-button";
import { ContactForm } from "@/components/site/contact-form";
import { topics, type Topic } from "@/features/leads/topics";
import { ButtonLink } from "@/components/ui/button";
import { identity } from "@/config/identity";
import { getPropertyDetails } from "@/features/properties/service";
import { serviceArea } from "@/data/places";

export const metadata: Metadata = {
  title: "Contact",
  description: `Ask a question about buying, selling or renting in ${serviceArea}.`,
  alternates: { canonical: "/contact" },
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const query = await searchParams;
  // Only a home that may be shown, and only while it can still be asked about.
  const found = await getPropertyDetails(one(query.home));
  const home = found && (found.status === "active" || found.status === "pending")
    ? { slug: found.slug, title: found.isDemo ? `Demonstration: ${found.title}` : found.title, place: found.place }
    : undefined;
  const wanted = one(query.topic);
  const topic: Topic = home && wanted === "viewing" && found?.status === "active" ? "viewing"
    : home ? "property"
    : Object.hasOwn(topics, wanted) && wanted !== "viewing" && wanted !== "property" ? (wanted as Topic) : "general";

  return (
    <section className="shell grid gap-x-[min(6vw,7rem)] gap-y-14 py-20 lg:grid-cols-2 lg:py-28">
      <div>
        <h1 className="text-display">{topic === "viewing" ? "Arrange a viewing" : "Ask us anything about the move"}</h1>
        <p className="mt-7 max-w-[44ch] text-lead">
          {topic === "viewing" ? "Say when suits you. The agent will reply to agree a time." : "A short message is enough. You do not need to have decided anything."}
        </p>
        <h2 className="mt-12 text-h3">Contact details</h2>
        <p className="mt-3">{identity.agentName}, {identity.agentTitle}<br />{identity.brokerageName}</p>
        <div className="mt-1"><ContactDetails /></div>
        <div className="mt-5"><WhatsAppButton text={home ? `Hi, I'd like to ask about "${home.title}" (${home.place}) on your website.` : "Hi, I found you through the Ahmadi Property website."} /></div>
        <h2 className="mt-10 text-h3">Prefer to set a time?</h2>
        <div className="mt-4"><ButtonLink href="/consultation" look="outline">Book a Consultation</ButtonLink></div>
      </div>
      <div className="border border-grey bg-white p-6 sm:p-10">
        <h2 className="mb-6 text-h2">{topic === "viewing" ? "Request a viewing" : "Send a message"}</h2>
        <ContactForm key={`${home?.slug}-${topic}`} home={home} topic={topic} />
      </div>
    </section>
  );
}
