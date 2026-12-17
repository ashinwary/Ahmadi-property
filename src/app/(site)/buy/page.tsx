import type { Metadata } from "next";
import { PropertySearch } from "@/components/home/property-search";
import { OutsideLink } from "@/components/site/outside-link";
import { ButtonLink } from "@/components/ui/button";
import { placeGroups, serviceAreaShort } from "@/data/places";

export const metadata: Metadata = {
  title: `Buying a home in ${serviceAreaShort}`,
  description: "What to settle before you start looking, the costs to plan for, and how a purchase moves from first viewing to closing day.",
  alternates: { canonical: "/buy" },
};

const fcac = "https://www.canada.ca/en/financial-consumer-agency/services/";
const costs = [
  { title: "Down payment", text: "The minimum is 5% of the first $500,000 and 10% of the part above it, up to $1.5 million. At $1.5 million or more, the minimum is 20%. Below 20%, you will typically need mortgage loan insurance.", label: "Financial Consumer Agency of Canada", url: `${fcac}mortgages/down-payment.html` },
  { title: "Closing costs", text: "Legal fees, inspection, title insurance and property tax adjustments. The federal agency suggests planning for 1.5% to 4% of the purchase price.", label: "Financial Consumer Agency of Canada", url: `${fcac}buying-home.html` },
  { title: "Ontario land transfer tax", text: "Paid when you buy land or a home. First-time buyers of an eligible home may be refunded some or all of it.", label: "Government of Ontario", url: "https://www.ontario.ca/document/land-transfer-tax/land-transfer-tax-refunds-first-time-homebuyers" },
  { title: "Toronto land transfer tax", text: "The City of Toronto has its own tax on homes bought within the city, with rates that changed in April 2026. Homes in Durham are outside it.", label: "City of Toronto", url: "https://www.toronto.ca/services-payments/property-taxes-utilities/municipal-land-transfer-tax-mltt/" },
];

const stages = [
  { title: "Before you look", points: ["Ask a lender or mortgage broker about preapproval. It shows the most you may be able to borrow, but it does not guarantee a mortgage.", "Separate what you need from what you would like. It makes every viewing easier to judge.", "Read the RECO Information Guide. An agent must give it to you and explain it before providing services."] },
  { title: "While you look", points: ["Visit at a different time of day before deciding. Light, traffic and noise all change.", "Ask for the age of the roof, furnace, windows and wiring.", "For a condominium, have your lawyer review the status certificate."] },
  { title: "When you offer", points: ["Decide your limit before you hear about other offers.", "Conditions such as financing and inspection protect you. Understand what you give up if you leave one out.", "Have your own lawyer review anything you are unsure of before you sign."] },
  { title: "Before you close", points: ["Arrange home insurance early, since lenders ask for proof of it.", "Book your final visit and check that everything included in the sale is there.", "Keep funds for closing where your lawyer can receive them on time."] },
];

export default function BuyPage() {
  return (
    <>
      <section className="shell pt-20 pb-14 lg:pt-28">
        <h1 className="max-w-[15ch] text-display">Buy with your eyes open</h1>
        <p className="mt-7 max-w-[54ch] text-lead">
          Most regrets come from things that could have been known earlier. This is what to settle, what to budget for and
          what to ask, in the order you will need it.
        </p>
        <div className="mt-9 flex flex-wrap gap-4">
          <ButtonLink href="/consultation">Book a Consultation</ButtonLink>
          <ButtonLink href="/communities" look="outline">Compare communities</ButtonLink>
        </div>
      </section>
      <section className="border-y border-grey bg-white">
        <div className="shell py-8"><h2 className="mb-5 text-h3">Search homes</h2><PropertySearch groups={placeGroups} /></div>
      </section>

      <section className="shell py-20 lg:py-28">
        <h2 className="text-h1">From first thoughts to closing</h2>
        <ol className="mt-12 grid gap-x-16 gap-y-14 md:grid-cols-2">
          {stages.map(({ title, points }) => (
            <li key={title}>
              <h3 className="border-b border-outline pb-4 text-h2">{title}</h3>
              <ul>{points.map((point) => <li key={point} className="border-b border-grey py-4"><p className="max-w-[56ch]">{point}</p></li>)}</ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-grey">
        <div className="shell grid gap-x-[min(4vw,4rem)] gap-y-10 py-20 lg:grid-cols-12 lg:py-28">
          <div className="lg:col-span-4">
            <h2 className="text-h1">The costs beyond the price</h2>
            <p className="mt-4 max-w-[40ch]">Checked in December 2026. Rules change, so follow the links for the current ones. This is general information, not mortgage, tax or legal advice.</p>
          </div>
          <dl className="lg:col-span-8">
            {costs.map(({ title, text, label, url }) => (
              <div key={title} className="border-t border-outline py-6 last:border-b">
                <dt className="font-serif text-h3 text-navy">{title}</dt>
                <dd className="mt-2 max-w-[60ch]">{text}<span className="mt-2 block text-small text-slate">Source: <OutsideLink href={url}>{label}</OutsideLink></span></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="shell grid gap-x-[min(4vw,4rem)] gap-y-8 py-20 lg:grid-cols-12 lg:py-28">
        <h2 className="text-h1 lg:col-span-5">Client, or on your own?</h2>
        <div className="lg:col-span-7">
          <p className="max-w-[58ch] text-lead">In an Ontario purchase, you are either a client of a brokerage or representing yourself.</p>
          <p className="mt-4 max-w-[60ch]">
            A client receives advice and services under an agreement with a brokerage. Someone representing themselves
            can get only limited help, from an agent who is working for the other side. Sending a question through this
            website does not make you a client.
          </p>
          <p className="mt-4 text-small text-slate">Source: <OutsideLink href="https://www.reco.on.ca/agents-and-brokerages/tresa-explained/tresa-faqs/">Real Estate Council of Ontario</OutsideLink></p>
          <div className="mt-8"><ButtonLink href="/contact?topic=buyer">Ask a question</ButtonLink></div>
        </div>
      </section>
    </>
  );
}
