import type { Metadata } from "next";
import { ListingPhoto, ListingPicture } from "@/components/property/listing-picture";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StructuredData } from "@/components/site/structured-data";
import { breadcrumbs, listing } from "@/features/seo/structured-data";
import { cache } from "react";
import { LocatorMap } from "@/components/community/locator-map";
import { demoSlides } from "@/components/property/demo-drawings";
import { DemoElevation } from "@/components/property/demo-elevation";
import { Gallery } from "@/components/property/gallery";
import { PropertyCard } from "@/components/property/property-card";
import { SaveButton } from "@/components/property/save-button";
import { StatusMark } from "@/components/property/status-mark";
import { ButtonLink } from "@/components/ui/button";
import { WhatsAppButton } from "@/components/site/whatsapp-button";
import { findPlace } from "@/data/places";
import { getPropertyDetails, getSimilarProperties } from "@/features/properties/service";
import { propertyTypes, type PropertyDetails } from "@/features/properties/types";
import { formatNumber, formatPrice } from "@/lib/format";

const load = cache(getPropertyDetails);
const named = (home: PropertyDetails) => (home.isDemo ? `Demonstration: ${home.title}` : home.title);
const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`;

export async function generateMetadata({ params }: PageProps<"/properties/[slug]">): Promise<Metadata> {
  const home = await load((await params).slug);
  if (!home) return { title: "Property not found", robots: { index: false } };
  const facts = [home.bedrooms && plural(home.bedrooms, "bedroom"), home.price !== null && formatPrice(home.price)].filter(Boolean).join(", ");
  return {
    title: `${named(home)}, ${home.place}`,
    description: `${propertyTypes[home.type]} in ${home.place}${facts ? `: ${facts}` : ""}. Listed by ${home.listingBrokerage}.`,
    alternates: { canonical: `/properties/${home.slug}` },
    // Demonstration homes are never indexed, and neither are homes no longer on the market.
    ...(home.isDemo || (home.status !== "active" && home.status !== "pending") ? { robots: { index: false, follow: true } } : {}),
  };
}

const statusNote: Partial<Record<PropertyDetails["status"], string>> = {
  pending: "An offer has been accepted, subject to conditions. You can still ask about this home.",
  sold: "This home has sold. The sale price is not shown.",
  leased: "This home has been leased.",
};

export default async function PropertyPage({ params }: PageProps<"/properties/[slug]">) {
  const home = await load((await params).slug);
  if (!home) notFound();
  const similar = await getSimilarProperties(home);
  const place = findPlace(home.community)!;
  const area = place.parent ? findPlace(place.parent)! : place;
  const ask = (topic: string) => `/contact?home=${home.slug}&topic=${topic}`;

  const details: [string, string | null][] = [
    ["Property type", `${propertyTypes[home.type]}`],
    ["Bedrooms", home.bedrooms === null ? null : String(home.bedrooms)],
    ["Bathrooms", home.bathrooms === null ? null : String(home.bathrooms)],
    ["Interior size", home.squareFeet === null ? null : `${formatNumber(home.squareFeet)} sq ft`],
    ["Lot size", home.lotSize],
    ["Parking spaces", home.parkingSpaces === null ? null : String(home.parkingSpaces)],
    ["Listed", new Date(`${home.listedAt.slice(0, 10)}T12:00:00`).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" })],
    ["Listing reference", home.listingReference],
  ];

  return (
    <div className="shell py-10 lg:py-14">
      {!home.isDemo && <StructuredData data={[listing(home), breadcrumbs([["Properties", "/properties"], [place.name, `/properties?location=${place.slug}`], [home.title, `/properties/${home.slug}`]])]} />}
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-x-2 text-slate">
          <li><Link href="/properties" className="text-link">Properties</Link></li>
          <li><span aria-hidden="true">/ </span><Link href={`/properties?location=${place.slug}`} className="text-link">{place.name}</Link></li>
          <li aria-current="page" className="wrap-anywhere"><span aria-hidden="true">/ </span>{named(home)}</li>
        </ol>
      </nav>

      <div className="mt-8 grid gap-x-[min(4vw,4rem)] gap-y-10 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7 xl:col-span-8">
          <Gallery title={named(home)} slides={home.isDemo ? demoSlides(home)
            : home.photos?.length ? home.photos.map((photo, index) => ({ alt: photo.alt, caption: photo.alt, node: <ListingPhoto photo={photo} size="full" eager={index === 0} /> }))
            : [{ alt: "No pictures yet", caption: "No pictures yet", node: <DemoElevation kind={home.drawing} /> }]}
            badge={home.isDemo ? <p className="absolute top-0 left-0 bg-navy px-3 py-1.5 text-small font-medium text-ivory">Demonstration property</p> : undefined} />
        </div>

        <aside className="min-w-0 self-start lg:sticky lg:top-28 lg:col-span-5 xl:col-span-4" aria-label="Summary">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-h2 font-semibold tabular-nums text-navy">{home.price === null ? "Price not shown" : formatPrice(home.price)}</p>
            <StatusMark status={home.status} />
          </div>
          <h1 className="mt-3 text-h2 wrap-break-word">{named(home)}</h1>
          <p className="mt-2 text-lead text-slate">{home.address ?? (place.parent ? `${place.name}, ${area.name}` : place.name)}</p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-grey pt-4 tabular-nums">
            {home.bedrooms !== null && <li>{plural(home.bedrooms, "bedroom")}</li>}
            {home.bathrooms !== null && <li>{plural(home.bathrooms, "bathroom")}</li>}
            {home.squareFeet !== null && <li>{formatNumber(home.squareFeet)} sq ft</li>}
          </ul>
          {statusNote[home.status] && <p className="mt-5 border-l-2 border-navy pl-4">{statusNote[home.status]}</p>}
          <div className="mt-7 flex flex-col gap-3">
            {home.status === "active" && <ButtonLink href={ask("viewing")}>Request a viewing</ButtonLink>}
            {home.status === "active" || home.status === "pending"
              ? <ButtonLink href={ask("property")} look={home.status === "active" ? "outline" : "main"}>Ask about this home</ButtonLink>
              : <ButtonLink href={`/properties?location=${area.slug}`}>See homes for sale in {area.name}</ButtonLink>}
            {(home.status === "active" || home.status === "pending") && (
              <WhatsAppButton text={`Hi, I'd like to ask about ${home.isDemo ? "the demonstration home" : "the home"} "${home.title}" (${home.place}) on your website.`} />
            )}
            <SaveButton slug={home.slug} title={home.title} className="justify-center" />
          </div>
          <p className="mt-6 text-small text-slate">Listed by {home.listingBrokerage}</p>
        </aside>
      </div>

      <div className="mt-20 grid gap-x-[min(4vw,4rem)] gap-y-16 lg:grid-cols-12">
        <section aria-labelledby="about" className="lg:col-span-7 xl:col-span-8">
          <h2 id="about" className="text-h2">About this home</h2>
          <div className="mt-5 flex max-w-[65ch] flex-col gap-4">{home.description.split(/\n{2,}/).map((text, number) => <p key={number}>{text}</p>)}</div>
          {home.features.length > 0 && (
            <>
              <h3 className="mt-10 text-h3">Features</h3>
              <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {home.features.map((feature) => <li key={feature} className="flex gap-3"><span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-bronze" />{feature}</li>)}
              </ul>
            </>
          )}
        </section>
        <section aria-labelledby="details" className="lg:col-span-5 xl:col-span-4">
          <h2 id="details" className="text-h2">Details</h2>
          <dl className="mt-5">
            {details.filter(([, value]) => value !== null).map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-x-6 border-b border-grey py-3">
                <dt className="text-slate">{label}</dt><dd className="font-medium text-navy tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section aria-labelledby="location" className="on-navy mt-20 grid items-center gap-x-[min(4vw,4rem)] gap-y-8 p-6 sm:p-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="location" className="text-h2">Location</h2>
          {home.address
            ? <p className="mt-4 text-lead">{home.address}</p>
            : <p className="mt-4 max-w-[44ch]">The exact address is not published. The map shows {place.parent ? `${place.name}, in ${area.name}` : place.name}. Ask the agent for details.</p>}
          <p className="mt-6"><Link href={`/communities/${place.slug}`} className="text-link">About {place.name}</Link></p>
        </div>
        <div className="lg:col-span-7 [&_svg]:max-h-[24rem]"><LocatorMap slug={place.slug} region={place.region} /></div>
      </section>

      {similar.length > 0 && (
        <section aria-labelledby="similar" className="mt-20">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 id="similar" className="text-h2">Similar homes for sale</h2>
            <Link href={`/properties?location=${area.slug}`} className="text-link">All homes in {area.name}</Link>
          </div>
          <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-x-8 gap-y-12">
            {similar.map((other) => <li key={other.slug}><PropertyCard property={other} image={<ListingPicture property={other} />} /></li>)}
          </ul>
        </section>
      )}

      <p className="mt-16 max-w-[70ch] border-t border-grey pt-5 text-small text-slate">
        Details are supplied by the listing brokerage and may change. Confirm anything important, such as size, taxes or fees, before relying on it.
      </p>
    </div>
  );
}
