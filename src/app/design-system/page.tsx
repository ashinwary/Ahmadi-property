import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoElevation } from "@/components/property/demo-elevation";
import { PropertyCard, type PropertyCardData } from "@/components/property/property-card";
import { StatusMark } from "@/components/property/status-mark";
import { IdentityMark } from "@/components/site/identity-mark";
import { AreasMap, mapCredit, RegionMap } from "@/components/site/region-map";
import { Button } from "@/components/ui/button";
import { ConsentField, SelectField, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

const colours = [
  ["Navy", "#101D2C", "Headings, main buttons, dark sections", "bg-navy text-ivory"],
  ["Charcoal", "#222831", "Body text", "bg-charcoal text-ivory"],
  ["Ivory", "#FAF9F6", "Page background", "bg-ivory text-navy"],
  ["Light grey", "#E9EAEC", "Quiet panels, dividers", "bg-grey text-navy"],
  ["Champagne gold", "#C5A46D", "Fine accents, and text on navy only", "bg-gold text-navy"],
  ["Bronze", "#7A5C28", "Links on light backgrounds", "bg-bronze text-ivory"],
] as const;

const demo = (title: string, price: number, place: string, bedrooms: number, bathrooms: number, squareFeet: number, status: PropertyCardData["status"]): PropertyCardData =>
  ({ title, price, place, bedrooms, bathrooms, squareFeet, status, listingBrokerage: "[Brokerage name]", isDemo: true });

const kinds = ["detached", "townhouse", "condo"] as const;
const homes = [
  demo("Detached home", 100001, "Example place", 4, 3, 2400, "active"),
  demo("Townhouse", 100002, "Example place", 3, 2.5, 1650, "active"),
  demo("Condominium", 100003, "Example place", 1, 1, 640, "pending"),
];

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="shell py-16 lg:py-24">
      <h2 className="text-h2">{title}</h2>
      {intro && <p className="mt-3 max-w-[60ch] text-slate">{intro}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

export default function DesignSystemPage() {
  if (process.env.VERCEL_ENV === "production") notFound(); // a working page, never public
  return (
    <>
      <header className="shell flex flex-wrap items-center justify-between gap-4 py-6">
        <IdentityMark />
        <p className="text-small text-slate">Design review, not a public page</p>
      </header>
      <main>
        <section className="shell pt-12 pb-16 lg:pt-20 lg:pb-24">
          <h1 className="text-display">
            <span className="block">Find Your Place. </span>
            <span className="block">Build Your Future.</span>
          </h1>
          <p className="mt-8 max-w-[52ch] text-lead">
            Discover exceptional real estate opportunities across Durham Region and southern Ontario with
            personalized guidance and a smarter approach to real estate.
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Button>Explore Properties</Button>
            <Button look="outline">Sell Your Property</Button>
          </div>
        </section>

        <section className="on-navy">
          <div className="shell py-16 lg:py-24">
            <h2 className="text-h1">From the lake north</h2>
            <p className="mt-4 mb-12 max-w-[56ch] text-mist">
              Durham Region, drawn from official boundaries. Choose a place on the map or in the list.
            </p>
            <RegionMap region="durham-region" />
            <h2 className="mt-24 mb-12 text-h1">Every area</h2>
            <AreasMap />
            <p className="mt-10 text-small text-mist">{mapCredit}</p>
          </div>
        </section>

        <Section title="Property listings" intro="Prices and details here are placeholders. Demonstration homes use drawings and a fixed label, so they cannot be mistaken for real listings.">
          <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
            {homes.map((home, index) => (
              <PropertyCard key={home.title} property={home} image={<DemoElevation kind={kinds[index] ?? "detached"} />} />
            ))}
          </div>
          <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3">
            <StatusMark status="active" /><StatusMark status="pending" /><StatusMark status="sold" />
            <StatusMark status="leased" /><StatusMark status="unavailable" />
          </div>
        </Section>

        <div className="bg-grey">
          <Section title="Forms and messages">
            <div className="grid gap-12 lg:grid-cols-2">
              <form className="flex flex-col gap-6" aria-label="Example form">
                <TextField label="Full name" name="name" autoComplete="name" />
                <TextField label="Email" name="email" type="email" autoComplete="email" defaultValue="name@example"
                  error="Enter a full email address, such as name@example.com." />
                <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional help="Only if you would like a call." />
                <SelectField label="I would like to" name="intent" defaultValue="buy">
                  <option value="buy">Buy a home</option>
                  <option value="sell">Sell a home</option>
                  <option value="other">Ask a question</option>
                </SelectField>
                <TextArea label="Message" name="message" optional />
                <ConsentField name="newsletter">Send me the newsletter by email. I can unsubscribe at any time.</ConsentField>
                <div><Button>Send message</Button></div>
              </form>
              <div className="flex flex-col gap-6">
                <Notice kind="success" title="Message received">This is how a confirmation looks.</Notice>
                <Notice kind="error" title="Your message was not sent">Check the email address, then send it again.</Notice>
                <Notice kind="info" title="No homes match all five filters">
                  Price is the filter that rules out the most homes. Raise it or choose a wider area.
                </Notice>
                <div className="flex flex-wrap gap-4">
                  <Button>Main</Button><Button look="outline">Second choice</Button><Button disabled>Not available</Button>
                </div>
                <p>Text links look <a className="text-link" href="#colour">like this one</a>.</p>
              </div>
            </div>
          </Section>
        </div>

        <div id="colour">
          <Section title="Colour">
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {colours.map(([name, value, use, look]) => (
                <li key={name} className={`flex min-h-44 flex-col justify-end border border-grey p-5 ${look}`}>
                  <p className="font-semibold">{name}</p><p className="text-small">{value}</p><p className="text-small">{use}</p>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <Section title="Typography">
          <div className="flex flex-col gap-8">
            <p className="font-serif text-display text-navy">Your property</p>
            <p className="font-serif text-h1 text-navy">Selling a townhouse in Whitby</p>
            <p className="font-serif text-h2 text-navy">What happens at a first consultation</p>
            <p className="font-serif text-h3 text-navy">Questions to ask before a viewing</p>
            <p className="max-w-[52ch] text-lead">Lead text introduces a page in one or two sentences.</p>
            <p className="max-w-[68ch]">Body text is set in Hanken Grotesk at a comfortable size, with lines short enough to follow easily. Figures line up in columns: <span className="tabular-nums">1,234,567</span>.</p>
            <p className="text-small text-slate">Small text is for supporting details only.</p>
          </div>
        </Section>
      </main>
      <footer className="on-navy"><div className="shell py-14"><IdentityMark tone="navy" /></div></footer>
    </>
  );
}
