import Link from "next/link";
import { AreaLocator } from "@/components/community/locator-map";
import { PropertySearch } from "@/components/home/property-search";
import { RegionMap } from "@/components/site/region-map";
import { StructuredData } from "@/components/site/structured-data";
import { ButtonLink } from "@/components/ui/button";
import type { getArea } from "@/data/areas";
import { placeGroups } from "@/data/places";
import { breadcrumbs } from "@/features/seo/structured-data";

const row = "grid gap-x-[min(4vw,4rem)] gap-y-8 lg:grid-cols-12";

/** A whole area: where it is, its towns, what its homes are like, and a search across all of it. */
export function AreaPage({ area }: { area: NonNullable<ReturnType<typeof getArea>> }) {
  const { slug, name, housing } = area;
  return (
    <>
      <StructuredData data={[breadcrumbs([["Communities", "/communities"], [name, `/communities/${slug}`]])]} />
      <section className="on-navy overflow-hidden">
        <div className={`shell ${row} items-center py-14 lg:py-20`}>
          <div className="lg:col-span-6">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap gap-x-2 text-mist">
                <li><Link href="/communities" className="text-link">Communities</Link></li>
                <li aria-current="page"><span aria-hidden="true">/ </span>{name}</li>
              </ol>
            </nav>
            <h1 className="mt-6 text-display wrap-break-word">{name}</h1>
            <p className="mt-6 max-w-[48ch] text-lead">{area.intro}</p>
            <div className="mt-9 flex flex-wrap gap-4">
              <ButtonLink href={`/properties?location=${slug}`} look="main-on-navy">See homes in {name}</ButtonLink>
              <ButtonLink href="/consultation" look="outline-on-navy">Book a Consultation</ButtonLink>
            </div>
          </div>
          <div className="lg:col-span-6"><AreaLocator region={slug} /></div>
        </div>
      </section>

      <section className="border-b border-grey bg-white">
        <div className="shell py-8">
          <h2 className="mb-5 text-h3">Search homes in {name}</h2>
          <PropertySearch groups={placeGroups} location={slug} />
        </div>
      </section>

      {area.guides.length > 0 && (
        <section className={`shell ${row} py-20 lg:py-28`}>
          <h2 className="text-h1 lg:col-span-4">Community guides</h2>
          <ul className="border-t border-outline lg:col-span-8">
            {area.guides.map((guide) => (
              <li key={guide.slug} className="border-b border-grey">
                <Link href={`/communities/${guide.slug}`} className="group grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-baseline">
                  <span className="font-serif text-h3 text-navy underline decoration-transparent decoration-1 underline-offset-8 transition-colors group-hover:decoration-bronze">{guide.name}</span>
                  <span>{guide.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="on-navy">
        <div className="shell py-20 lg:py-28">
          <h2 className="text-h1">Towns in {name}</h2>
          <p className="mt-4 mb-12 max-w-[54ch] text-lead text-mist">
            {area.guides.length > 0 ? "Choose a town to read its guide or see its homes." : "Choose a town to see its homes."}
          </p>
          <RegionMap region={slug} withLinks />
        </div>
      </section>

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

      <section className="border-t border-grey">
        <div className="shell flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 lg:py-24">
          <div>
            <h2 className="max-w-[18ch] text-h1">Buying or selling in {name}?</h2>
            <p className="mt-4 max-w-[48ch] text-lead">Ask about a town, a price range or the right time to list.</p>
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
