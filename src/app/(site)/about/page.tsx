import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { OwnerNote } from "@/components/ui/owner-note";
import { identity } from "@/config/identity";
import { AgentPortrait } from "@/components/site/agent-portrait";
import { serviceArea } from "@/data/places";

export const metadata: Metadata = {
  title: "About",
  description: "Who is behind Ahmadi Property, how the business is set up, and how listings, facts and personal details are handled.",
  alternates: { canonical: "/about" },
};

const promises = [
  ["Listings are real and current", "A home is shown as available only while it is active and verified. Sold homes are marked as sold."],
  ["Facts have sources", "Our community guides are built from official sources, and name them. We do not publish school ratings or market figures we cannot verify."],
  ["Everyone is welcome", "We never sort people or recommend areas by race, religion, family status, disability or any other ground protected by Ontario's Human Rights Code."],
  ["Advice has limits", "We advise on real estate. Mortgage, legal, tax and appraisal questions go to people qualified to answer them."],
];

export default function AboutPage() {
  return (
    <>
      <section className="shell grid items-center gap-x-[min(4vw,4rem)] gap-y-12 py-16 md:grid-cols-12 lg:py-24">
        <div className="md:col-span-7">
          {/* Its own heading: the positioning line closes every page in the footer, a few screens below. */}
          <h1 className="text-display"><span className="block">One agent,</span> from first question to closing day.</h1>
          <p className="mt-8 max-w-[50ch] text-lead">
            Ahmadi Property is the practice of one real estate agent, working with buyers and sellers across {serviceArea}.
          </p>
        </div>
        <AgentPortrait background="bg-grey" className="md:col-span-5 lg:col-span-4 lg:col-start-9" />
      </section>

      <section className="border-t border-grey">
        <div className="shell grid gap-x-[min(4vw,4rem)] gap-y-8 py-20 lg:grid-cols-12 lg:py-28">
          <div className="lg:col-span-5">
            <h2 className="text-h1">{identity.agentName}</h2>
            <p className="mt-4">{identity.agentTitle}<br />{identity.brokerageName}</p>
          </div>
          <div className="lg:col-span-7">
            <p className="max-w-[58ch] text-lead">{identity.agentBiography}</p>
            <div className="mt-6"><OwnerNote>Useful things to include: when you were first registered, the languages you work in, and the areas you know best. Only facts you can support.</OwnerNote></div>
          </div>
        </div>
      </section>

      <section className="on-navy">
        <div className="shell py-20 lg:py-28">
          <h2 className="text-h1">How we work</h2>
          <dl className="mt-12 grid gap-x-16 gap-y-10 md:grid-cols-2">
            {promises.map(([title, text]) => <div key={title}><dt className="font-serif text-h3">{title}</dt><dd className="mt-2 max-w-[52ch] text-mist">{text}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="shell grid gap-x-[min(4vw,4rem)] gap-y-8 py-20 lg:grid-cols-12 lg:py-28">
        <h2 className="text-h1 lg:col-span-5">Who you are dealing with</h2>
        <div className="lg:col-span-7">
          <p className="max-w-[60ch]">
            Ahmadi Property is not a brokerage. Real estate services are provided through {identity.brokerageName}, where
            the agent is registered. Any agreement you sign is with the brokerage.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <ButtonLink href="/consultation">Book a Consultation</ButtonLink>
            <ButtonLink href="/contact" look="outline">Contact</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
