import type { Metadata } from "next";
import { ContactDetails } from "@/components/site/contact-details";
import { ConsultationForm } from "@/components/site/consultation-form";
import { identity } from "@/config/identity";
import { consultationTopics, type ConsultationTopic } from "@/features/leads/topics";
import { serviceArea } from "@/data/places";

export const metadata: Metadata = {
  title: "Book a consultation",
  description: `Ask for a consultation about buying, selling or renting in ${serviceArea}. The agent replies to agree a time.`,
  alternates: { canonical: "/consultation" },
};

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const steps = [
  ["You send this request", "Say what it is about and which times suit you. It takes a minute."],
  ["The agent replies", "By email, or by phone if you give a number, to agree a time and place."],
  ["You meet", "Bring your questions. There is no obligation, and nothing is signed at a first meeting."],
];

export default async function ConsultationPage({ searchParams }: PageProps<"/consultation">) {
  const wanted = one((await searchParams).about);
  const about: ConsultationTopic = Object.hasOwn(consultationTopics, wanted) ? (wanted as ConsultationTopic) : "unsure";
  return (
    // On phones the form comes straight after the steps; the other ways to reach the agent follow it.
    <section className="shell grid gap-x-[min(6vw,7rem)] gap-y-14 py-20 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:py-28">
      <div>
        <h1 className="text-display">{about === "selling" ? "Request a valuation consultation" : "Book a consultation"}</h1>
        <p className="mt-7 max-w-[44ch] text-lead">This is a request, not a booking. Nothing is fixed until the agent confirms a time with you.</p>
        <h2 className="mt-12 text-h3">What happens next</h2>
        <ol className="mt-5 flex flex-col gap-5">
          {steps.map(([title, text], index) => (
            <li key={title} className="grid grid-cols-[2rem_1fr] gap-x-3">
              <span className="font-serif text-h3 text-bronze" aria-hidden="true">{index + 1}</span>
              <div><p className="font-medium text-navy">{title}</p><p className="mt-1 max-w-[46ch]">{text}</p></div>
            </li>
          ))}
        </ol>
      </div>
      <div className="border border-grey bg-white p-6 sm:p-10 lg:row-span-2 lg:self-start">
        <h2 className="mb-6 text-h2">Request a consultation</h2>
        <ConsultationForm key={about} about={about} />
      </div>
      <div>
        <h2 className="text-h3">Prefer to call or write?</h2>
        <p className="mt-3">{identity.agentName}, {identity.agentTitle}<br />{identity.brokerageName}</p>
        <div className="mt-1"><ContactDetails /></div>
      </div>
    </section>
  );
}
