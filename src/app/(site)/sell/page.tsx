import type { Metadata } from "next";
import { FloorPlan } from "@/components/home/floor-plan";
import { ButtonLink } from "@/components/ui/button";
import { serviceAreaShort } from "@/data/places";

export const metadata: Metadata = {
  title: `Selling your home in ${serviceAreaShort}`,
  description: "How a valuation consultation works, what to prepare before listing, and what to ask any agent before you sign.",
  alternates: { canonical: "/sell" },
};

const visit = [
  ["The home itself", "Layout, condition, updates, light, lot and anything a buyer will notice first."],
  ["Comparable sales", "Recent sales of similar homes nearby, and why each one is or is not a fair comparison."],
  ["Your timing", "When you need to move, whether you are also buying, and how much flexibility you have."],
  ["What to do first", "The repairs and preparation likely to matter, and the ones that are not worth paying for."],
];
const papers = [
  "Property tax bill and recent utility bills", "Survey, if you have one", "Permits and receipts for renovations",
  "Warranties for the roof, furnace, windows or appliances", "Rental agreements, such as a water heater", "For a condominium, the fees and the rules",
];
const questions = [
  "What will you charge, and what does it include?", "How did you arrive at this price, and what would change your mind?",
  "Which photographs, floor plans and advertising will you arrange?", "Who will be at the showings, and how will I hear about them?",
  "What happens if you also represent a buyer for my home?", "How can I end the agreement if it is not working?",
];

export default function SellPage() {
  return (
    <>
      <section className="shell grid items-center gap-x-16 gap-y-12 pt-20 pb-20 lg:grid-cols-2 lg:pt-28">
        <div>
          <h1 className="max-w-[12ch] text-display">Start with a price you can defend</h1>
          <p className="mt-7 max-w-[48ch] text-lead">
            An online estimate has never stood in your kitchen. We visit, compare and explain the reasoning, so you can
            judge it for yourself.
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <ButtonLink href="/consultation?about=selling">Request a valuation consultation</ButtonLink>
            <ButtonLink href="/contact?topic=seller" look="outline">Ask a question</ButtonLink>
          </div>
        </div>
        <FloorPlan />
      </section>

      <section className="on-navy">
        <div className="shell py-20 lg:py-28">
          <h2 className="text-h1">What the consultation covers</h2>
          <dl className="mt-12 grid gap-x-16 gap-y-10 md:grid-cols-2">
            {visit.map(([title, text]) => <div key={title}><dt className="font-serif text-h3">{title}</dt><dd className="mt-2 max-w-[50ch] text-mist">{text}</dd></div>)}
          </dl>
          <p className="mt-14 max-w-[64ch] border-t border-slate pt-6">
            You receive a suggested listing range and the reasons for it. It is an opinion of value for listing, not an
            appraisal, and no one can promise what a home will sell for.
          </p>
        </div>
      </section>

      <section className="shell grid gap-x-[min(4vw,4rem)] gap-y-8 py-20 lg:grid-cols-12 lg:py-28">
        <div className="lg:col-span-5">
          <h2 className="text-h1">Papers worth finding early</h2>
          <p className="mt-4 max-w-[42ch]">Buyers ask for these. Having them ready avoids delays once an offer is on the table.</p>
        </div>
        <ul className="lg:col-span-7">
          {papers.map((paper) => <li key={paper} className="border-t border-grey py-4 last:border-b">{paper}</li>)}
        </ul>
      </section>

      <section className="bg-grey">
        <div className="shell py-20 lg:py-28">
          <h2 className="max-w-[18ch] text-h1">Ask any agent these, including us</h2>
          <ul className="mt-10 grid gap-x-16 md:grid-cols-2">
            {questions.map((question) => <li key={question} className="border-t border-outline py-5 font-serif text-h3 text-navy">{question}</li>)}
          </ul>
        </div>
      </section>

      <section className="shell flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 lg:py-24">
        <div>
          <h2 className="text-h1">Ready to talk about your home?</h2>
          <p className="mt-4 max-w-[54ch] text-lead">You can ask for a visit long before you plan to list.</p>
          <p className="mt-4 max-w-[60ch] text-small text-slate">If your home is already listed with another brokerage, please speak with your current agent. This is not meant to solicit homes under agreement.</p>
        </div>
        <ButtonLink href="/consultation?about=selling">Request a valuation consultation</ButtonLink>
      </section>
    </>
  );
}
