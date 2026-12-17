import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StructuredData } from "@/components/site/structured-data";
import { breadcrumbs } from "@/features/seo/structured-data";
import { LocatorMap } from "@/components/community/locator-map";
import { PropertySearch } from "@/components/home/property-search";
import { OutsideLink } from "@/components/site/outside-link";
import { ButtonLink } from "@/components/ui/button";
import { AreaPage } from "@/components/community/area-page";
import { areaPageSlugs, getArea } from "@/data/areas";
import { factsChecked, getCommunity, guideSlugs } from "@/data/communities";
import { placeGroups, regionNames } from "@/data/places";

export const dynamicParams = false;
// A community guide, or the page for a whole area such as Durham Region.
export const generateStaticParams = () => [...guideSlugs(), ...areaPageSlugs()].map((slug) => ({ slug }));

export async function generateMetadata({ params }: PageProps<"/communities/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const area = getArea(slug);
  if (area) {
    return {
      title: `${area.name} real estate: towns, homes and search`,
      description: `${area.intro} Search homes across ${area.name}, with 2021 Census figures on its housing.`,
      alternates: { canonical: `/communities/${area.slug}` },
    };
  }
  const place = getCommunity(slug);
  return place ? { title: `${place.name} real estate and community guide`, description: `${place.name}: ${place.summary}. Homes, transit, parks and local services, with sources.`, alternates: { canonical: `/communities/${place.slug}` } } : {};
}

const checkedOn = new Date(`${factsChecked}T12:00:00`).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
const row = "grid gap-x-[min(4vw,4rem)] gap-y-8 lg:grid-cols-12";

export default async function CommunityPage({ params }: PageProps<"/communities/[slug]">) {
  const { slug: wanted } = await params;
  const area = getArea(wanted);
  if (area) return <AreaPage area={area} />;
  const place = getCommunity(wanted);
  if (!place) notFound();
  const { slug, name, region, parent, housing } = place;

  return (
    <>
      <StructuredData data={[breadcrumbs([
        ["Communities", "/communities"],
        ...(areaPageSlugs().includes(region as never) ? [[regionNames[region], `/communities/${region}`] as [string, string]] : []),
        ...(parent ? [[parent.name, `/communities/${parent.slug}`] as [string, string]] : []),
        [name, `/communities/${slug}`],
      ])]} />
      <section className="on-navy overflow-hidden">
        <div className={`shell ${row} items-center py-14 lg:py-20`}>
          <div className="lg:col-span-6">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap gap-x-2 text-mist">
                <li><Link href="/communities" className="text-link">Communities</Link></li>
                {areaPageSlugs().includes(region as never) && <li><span aria-hidden="true">/ </span><Link href={`/communities/${region}`} className="text-link">{regionNames[region]}</Link></li>}
                {parent && <li><span aria-hidden="true">/ </span><Link href={`/communities/${parent.slug}`} className="text-link">{parent.name}</Link></li>}
                <li aria-current="page"><span aria-hidden="true">/ </span>{name}</li>
              </ol>
            </nav>
            <h1 className="mt-6 text-display wrap-break-word">{name}</h1>
            <p className="mt-6 max-w-[48ch] text-lead">{place.intro}</p>
            <div className="mt-9 flex flex-wrap gap-4">
              <ButtonLink href={`/properties?location=${slug}`} look="main-on-navy">See homes in {name}</ButtonLink>
              <ButtonLink href="/consultation" look="outline-on-navy">Book a Consultation</ButtonLink>
            </div>
          </div>
          <div className="lg:col-span-6"><LocatorMap slug={slug} region={region} /></div>
        </div>
      </section>

      <section className="border-b border-grey bg-white">
        <div className="shell py-8">
          <h2 className="mb-5 text-h3">Search homes in {name}</h2>
          <PropertySearch groups={placeGroups} location={slug} />
        </div>
      </section>

      <section className={`shell ${row} py-20 lg:py-28`}>
        <h2 className="text-h1 lg:col-span-4">Getting to know {name}</h2>
        <div className="lg:col-span-8">
          {place.highlights.map(({ title, text, source }) => (
            <div key={title} className="border-t border-outline py-7 last:border-b">
              <h3 className="text-h3">{title}</h3>
              <p className="mt-2 max-w-[60ch]">{text}</p>
              <p className="mt-2 text-small text-slate">Source: <OutsideLink href={source.url}>{source.label}</OutsideLink></p>
            </div>
          ))}
        </div>
      </section>

      {housing && (
        <section className="bg-grey">
          <div className={`shell ${row} py-20 lg:py-28`}>
            <div className="lg:col-span-5">
              <h2 className="text-h2">The homes here</h2>
              <p className="mt-4 max-w-[44ch]">
                The 2021 Census counted {housing.homes} occupied homes in {name}, and a population of {housing.population}.
              </p>
            </div>
            <div className="lg:col-span-7">
              <dl>
                {housing.types.map(({ label, share }) => (
                  <div key={label} className="flex items-baseline justify-between gap-6 border-t border-outline py-3 last:border-b">
                    <dt>{label}</dt><dd className="font-semibold tabular-nums text-navy">{share}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-small text-slate">
                Share of occupied homes, rounded. Source: Statistics Canada, Census Profile, 2021 Census of Population.
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="shell grid gap-x-[min(4vw,4rem)] gap-y-14 py-20 md:grid-cols-2 lg:py-28">
        <div>
          <h2 className="text-h2">Getting around</h2>
          {place.transit.map((line) => <p key={line} className="mt-4 max-w-[52ch]">{line}</p>)}
          <p className="mt-4 text-small text-slate">From the published {place.timetables}, checked {checkedOn}. Service changes, so confirm before you rely on it.</p>
        </div>
        <div>
          <h2 className="text-h2">Local services</h2>
          <ul className="mt-3">
            {place.services.map(({ label, url }) => <li key={url} className="flex min-h-11 items-center"><OutsideLink href={url}>{label}</OutsideLink></li>)}
          </ul>
        </div>
        {place.settlements.length > 0 && (
          <div>
            <h2 className="text-h2">Places within {name}</h2>
            <p className="mt-4 max-w-[52ch]">{place.settlements.join(", ")}.</p>
            <p className="mt-3 text-small text-slate">A selection from the Canadian Geographical Names Database.</p>
          </div>
        )}
        {parent && (
          <div>
            <h2 className="text-h2">The homes here</h2>
            <p className="mt-4 max-w-[52ch]">
              The housing figures we use are published for {parent.name} as a whole, not for {name} alone.{" "}
              <Link className="text-link" href={`/communities/${parent.slug}`}>See the figures for {parent.name}</Link>
            </p>
          </div>
        )}
        <div>
          <h2 className="text-h2">Nearby communities</h2>
          <ul className="mt-3 flex flex-wrap gap-x-7">
            {place.nearby.map((other) => <li key={other.slug}><Link className="text-link inline-flex min-h-11 items-center" href={`/communities/${other.slug}`}>{other.name}</Link></li>)}
          </ul>
        </div>
      </section>

      <section className="border-t border-grey">
        <div className="shell flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 lg:py-24">
          <div>
            <h2 className="max-w-[18ch] text-h1">Buying or selling in {name}?</h2>
            <p className="mt-4 max-w-[48ch] text-lead">Ask about a street, a price range or the right time to list.</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <ButtonLink href="/consultation">Book a Consultation</ButtonLink>
            <ButtonLink href="/contact" look="outline">Ask a question</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
