import { connection } from "next/server";
import Link from "next/link";
import { FloorPlan } from "./floor-plan";
import { NewsletterForm } from "./newsletter-form";
import { ListingPicture } from "@/components/property/listing-picture";
import { PropertyCard } from "@/components/property/property-card";
import { ContactDetails } from "@/components/site/contact-details";
import { RegionMap } from "@/components/site/region-map";
import { ButtonLink } from "@/components/ui/button";
import { OwnerNote } from "@/components/ui/owner-note";
import { identity } from "@/config/identity";
import { showOwnerNotes } from "@/config/stage";
import { AskButton } from "@/components/advisor/ask-button";
import { AgentPortrait } from "@/components/site/agent-portrait";
import { advisorSettings, isUnavailable } from "@/features/ai/config";
import { publishedTestimonials } from "@/features/content/testimonials";
import { getFeaturedProperties } from "@/features/properties/service";
import { placesIn, regions } from "@/data/places";

const space = "shell py-20 lg:py-32";

export async function FeaturedProperties() {
  await connection(); // read on every visit, so a sold home disappears at once
  // If listings cannot be read, the homepage still loads without this section. The error is in the server log.
  const featured = await getFeaturedProperties().catch(() => null);
  if (!featured) return null;
  const [first, ...rest] = featured;
  return (
    <section className={space}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 className="text-h1">Featured properties</h2>
        <Link href="/properties" className="text-link inline-flex min-h-11 items-center">See all properties</Link>
      </div>
      {first ? (
        <div className="mt-12 grid gap-x-[min(4vw,4rem)] gap-y-14 lg:grid-cols-12">
          <div className="lg:col-span-7"><PropertyCard property={first} image={<ListingPicture property={first} />} shape="fill" /></div>
          <div className="grid content-between gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {rest.slice(0, 2).map((home) => (
              <PropertyCard key={home.title} property={home} image={<ListingPicture property={home} />} shape="wide" />
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-8 max-w-[56ch] text-lead">
          No homes are featured right now. Tell us what you are looking for and we will help you find it.
        </p>
      )}
    </section>
  );
}

export function DiscoverDurham() {
  return (
    <section className="on-navy">
      <div className={space}>
        <h2 className="text-h1">Discover Durham Region</h2>
        <p className="mt-4 mb-12 max-w-[54ch] text-lead text-mist">
          From the Lake Ontario shore to the townships in the north. Choose a place to start looking.
        </p>
        <RegionMap region="durham-region" withLinks />
      </div>
    </section>
  );
}

export function ExploreAreas() {
  const others = regions.filter(({ slug }) => slug !== "durham-region");
  return (
    <section className={space}>
      <div className="grid gap-x-[min(4vw,4rem)] gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="text-h1">Beyond Durham</h2>
          <p className="mt-4 max-w-[40ch] text-lead">From the city to Niagara and west to Oxford County. Start with the area you know.</p>
        </div>
        <ul className="grid gap-x-12 sm:grid-cols-2 lg:col-span-8">
          {others.map(({ slug, name }) => {
            const towns = placesIn(slug).filter((place) => !place.parent && place.slug !== slug).length;
            return (
              <li key={slug} className="border-b border-grey">
                <Link href={`/communities/${slug}`} className="group flex min-h-20 flex-wrap items-baseline justify-between gap-x-4 py-4">
                  <span className="font-serif text-h2 text-navy underline decoration-transparent decoration-1 underline-offset-8 transition-colors group-hover:decoration-bronze">{name}</span>
                  {towns > 0 && <span className="text-small text-slate">{towns} towns and cities</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const buyingSteps = [
  ["Talk about what you need", "Budget, location, timing and the things you will not compromise on."],
  ["See homes that fit", "Compare listings on facts, then visit the ones worth your time."],
  ["Prepare an offer", "Go through price, conditions and dates before anything is signed."],
  ["Reach closing day", "Keep track of inspections, documents and deadlines with the professionals you choose."],
];

export function FindYourHome() {
  return (
    <section className="bg-grey">
      <div className={`${space} grid gap-x-[min(4vw,4rem)] gap-y-12 lg:grid-cols-12`}>
        <div className="lg:col-span-5">
          <h2 className="text-h1">Find your dream home</h2>
          <p className="mt-4 max-w-[42ch] text-lead">A clear path from first conversation to front door.</p>
          <div className="mt-8"><ButtonLink href="/buy">Start with buying</ButtonLink></div>
        </div>
        <ol className="lg:col-span-7">
          {buyingSteps.map(([title, text], index) => (
            <li key={title} className="grid grid-cols-[3rem_1fr] border-t border-outline py-6 last:border-b">
              <span className="font-serif text-h3 text-bronze" aria-hidden="true">{index + 1}</span>
              <div><h3 className="text-h3">{title}</h3><p className="mt-1 max-w-[52ch]">{text}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SellYourProperty() {
  return (
    <section className={`${space} grid items-center gap-x-16 gap-y-12 lg:grid-cols-2`}>
      <div>
        <h2 className="text-h1">Selling your property</h2>
        <p className="mt-5 max-w-[50ch] text-lead">
          A price worth trusting starts with seeing the home. We do not offer instant online estimates.
        </p>
        <p className="mt-5 max-w-[56ch]">
          A valuation consultation covers the condition of your home, comparable sales, your timing and what is worth
          doing before it is listed. You decide what happens next.
        </p>
        <div className="mt-8"><ButtonLink href="/sell">Request a valuation consultation</ButtonLink></div>
      </div>
      <FloorPlan />
    </section>
  );
}

const reasons = [
  ["Listings you can rely on", "Only active, verified homes are shown as available. When a home sells, it stops appearing as available."],
  ["Durham first", "Every community in the region has its own place here, from Pickering to Brock."],
  ["Straight answers", "Facts come with sources. If something is not known, we say so."],
  ["Your details, your choice", "Phone numbers are optional, and the newsletter is only for people who ask for it."],
];

export function WhyChoose() {
  return (
    <section className="border-t border-grey">
      <div className={space}>
        <h2 className="max-w-[16ch] text-h1">Why choose Ahmadi Property?</h2>
        <dl className="mt-12 grid gap-x-16 gap-y-10 md:grid-cols-2">
          {reasons.map(([title, text]) => (
            <div key={title}><dt className="font-serif text-h3 text-navy">{title}</dt><dd className="mt-2 max-w-[50ch]">{text}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function MeetTheAgent() {
  return (
    <section className="bg-grey">
      <div className={`${space} grid items-center gap-x-[min(4vw,4rem)] gap-y-10 md:grid-cols-12`}>
        <AgentPortrait className="md:col-span-5 lg:col-span-4" />
        <div className="md:col-span-7">
          <h2 className="text-h1">Meet your real estate agent</h2>
          <p className="mt-6 text-lead font-semibold text-navy">{identity.agentName}</p>
          <p>{identity.agentTitle}, {identity.brokerageName}</p>
          <p className="mt-5 max-w-[56ch]">{identity.agentBiography}</p>
          <div className="mt-8"><ButtonLink href="/about" look="outline">About your agent</ButtonLink></div>
        </div>
      </div>
    </section>
  );
}

const questions = [
  "Find me a home in Oshawa under $800,000.",
  "I want to sell my townhouse in Whitby.",
  "What should I consider before buying my first home?",
];

/** Shown only while Ahmadi AI is switched on, so the public site never offers a chat it cannot open. */
export function AiAdvisor() {
  const on = !isUnavailable(advisorSettings());
  if (!on && !showOwnerNotes) return null;
  return (
    <section className={`${space} grid gap-x-[min(4vw,4rem)] gap-y-12 lg:grid-cols-12`}>
      <div className="lg:col-span-5">
        <h2 className="text-h1">Ahmadi AI, your personal property advisor</h2>
        <p className="mt-5 max-w-[46ch] text-lead">
          An AI assistant that searches our own listings, explains why a home fits, and says so when nothing does.
        </p>
        <p className="mt-5 max-w-[50ch]">
          It is software, not a person. It does not give legal, mortgage or appraisal advice, and it passes your details
          on only when you confirm.
        </p>
      </div>
      <div className="lg:col-span-7">
        <h3 className="text-h3">{on ? "Try asking" : "Things you will be able to ask"}</h3>
        <ul className="mt-4">
          {questions.map((question) => (
            <li key={question} className="border-t border-grey last:border-b">
              {on ? <AskButton question={question} /> : <p className="py-5 font-serif text-h3 text-navy">{question}</p>}
            </li>
          ))}
        </ul>
        {!on && (
          <div className="mt-6"><OwnerNote>Ahmadi AI is switched off until the Anthropic key, the daily spending limit and the database are set up. Until then this section and the chat button stay hidden on the public site.</OwnerNote></div>
        )}
      </div>
    </section>
  );
}

/** Real clients' words, published from the dashboard with their written consent. Hidden until there are some. */
export async function Testimonials() {
  await connection(); // a testimonial whose consent ends disappears at once
  const quotes = await publishedTestimonials().catch(() => []);
  if (quotes.length > 0) {
    return (
      <section className="border-t border-grey">
        <div className={space}>
          <h2 className="text-h1">Client testimonials</h2>
          <ul className="mt-10 grid gap-x-12 gap-y-12 md:grid-cols-2">
            {quotes.slice(0, 6).map((t) => (
              <li key={t.name + t.quote}>
                <figure className="border-l-[3px] border-gold pl-6">
                  <blockquote className="font-serif text-h3 text-navy">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-4 font-medium">{t.name}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }
  if (!showOwnerNotes) return null;
  return (
    <section className="border-t border-grey">
      <div className={space}>
        <h2 className="text-h1">Client testimonials</h2>
        <div className="mt-6">
          <OwnerNote>This section stays hidden on the public site until you publish real testimonials, with written consent, from the dashboard.</OwnerNote>
        </div>
      </div>
    </section>
  );
}

export function Consultation() {
  return (
    <section className="bg-grey">
      <div className={`${space} flex flex-wrap items-end justify-between gap-x-16 gap-y-8`}>
        <div>
          <h2 className="max-w-[14ch] text-display">Schedule a consultation</h2>
          <p className="mt-6 max-w-[50ch] text-lead">Buying, selling or still deciding. Tell us when suits you, and we will reply to arrange a time.</p>
        </div>
        <ButtonLink href="/consultation">Book a Consultation</ButtonLink>
      </div>
    </section>
  );
}

export function ContactAndNewsletter() {
  return (
    <div className={`${space} grid gap-x-16 gap-y-16 md:grid-cols-2`}>
      <section>
        <h2 className="text-h2">Contact information</h2>
        <p className="mt-4">{identity.agentName}<br />{identity.brokerageName}</p>
        <div className="mt-2"><ContactDetails /></div>
      </section>
      <section>
        <h2 className="text-h2">Newsletter</h2>
        <p className="mt-4 mb-5 max-w-[46ch]">Occasional updates on listings and communities, by email.</p>
        <NewsletterForm />
      </section>
    </div>
  );
}
