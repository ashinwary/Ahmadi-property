import Link from "next/link";
import type { ReactNode } from "react";
import { formatNumber, formatPrice } from "@/lib/format";
import { SaveButton } from "./save-button";
import { StatusMark, type ListingStatus } from "./status-mark";

export type PropertyCardData = {
  slug?: string;
  title: string;
  price: number | null;
  place: string;
  bedrooms: number | null;
  bathrooms: number | null;
  squareFeet: number | null;
  status: ListingStatus;
  listingBrokerage: string;
  isDemo: boolean;
};

const shapes = {
  standard: "aspect-4/3",
  wide: "aspect-4/3 lg:aspect-2/1",
  fill: "aspect-4/3 lg:aspect-auto lg:grow", // takes the height its neighbours need
};

type Props = { property: PropertyCardData; image: ReactNode; shape?: keyof typeof shapes; headingLevel?: "h2" | "h3" | "h4" };

/** The title is the link. The picture links too, but is skipped by keyboard and screen readers to avoid a repeat. */
function Title({ property: { slug, title, isDemo }, as: Heading }: { property: PropertyCardData; as: "h2" | "h3" | "h4" }) {
  const text = isDemo ? `Demonstration: ${title}` : title;
  return <Heading className="mt-1 text-h3 wrap-break-word">{slug ? <Link href={`/properties/${slug}`} className="hover:underline">{text}</Link> : text}</Heading>;
}
const Picture = ({ slug, children }: { slug?: string; children: ReactNode }) =>
  slug ? <Link href={`/properties/${slug}`} tabIndex={-1} aria-hidden="true" className="block size-full">{children}</Link> : children;

const DemoLabel = () => <p className="absolute top-0 left-0 bg-navy px-3 py-1.5 text-small font-medium text-ivory">Demonstration property</p>;
const Price = ({ price }: { price: number | null }) => <p className="text-lead font-semibold tabular-nums text-navy">{price === null ? "Price not shown" : formatPrice(price)}</p>;

function Facts({ property: { bedrooms, bathrooms, squareFeet }, className = "" }: { property: PropertyCardData; className?: string }) {
  if (bedrooms === null && bathrooms === null && squareFeet === null) return null;
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1 tabular-nums ${className}`}>
      {bedrooms !== null && <li>{bedrooms} {bedrooms === 1 ? "bedroom" : "bedrooms"}</li>}
      {bathrooms !== null && <li>{bathrooms} {bathrooms === 1 ? "bathroom" : "bathrooms"}</li>}
      {squareFeet !== null && <li>{formatNumber(squareFeet)} sq ft</li>}
    </ul>
  );
}

export function PropertyCard({ property, image, headingLevel: Heading = "h3", shape = "standard" }: Props) {
  const { slug, title, price, place, status, listingBrokerage, isDemo } = property;
  return (
    <article className={`flex flex-col ${shape === "fill" ? "h-full" : ""}`}>
      <div className={`relative overflow-hidden ${shapes[shape]}`}>
        <Picture slug={slug}>{image}</Picture>
        {isDemo && <DemoLabel />}
      </div>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <Price price={price} />
        <StatusMark status={status} />
      </div>
      <Title property={property} as={Heading} />
      <p className="text-slate">{place}</p>
      <Facts property={property} className="mt-3 border-t border-grey pt-3" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-slate">Listed by {listingBrokerage}</p>
        {slug && <SaveButton slug={slug} title={title} />}
      </div>
    </article>
  );
}

/** The same facts on one line, for comparing many homes. */
export function PropertyRow({ property, image, headingLevel: Heading = "h3", compact = false }: Props & { compact?: boolean }) {
  const { slug, title, price, place, status, listingBrokerage, isDemo } = property;
  return (
    <article className={`grid gap-x-7 gap-y-4 py-6 ${compact ? "" : "sm:grid-cols-[min(13rem,38%)_minmax(0,1fr)]"}`}>
      {!compact && <div className="relative aspect-4/3 overflow-hidden"><Picture slug={slug}>{image}</Picture>{isDemo && <DemoLabel />}</div>}
      <div className="flex min-w-0 flex-col">
        {compact && isDemo && <p className="mb-2 self-start bg-navy px-3 py-1 text-small font-medium text-ivory">Demonstration property</p>}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4"><Price price={price} /><StatusMark status={status} /></div>
        <Title property={property} as={Heading} />
        <p className="text-slate">{place}</p>
        <Facts property={property} className="mt-2" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-small text-slate">Listed by {listingBrokerage}</p>
          {slug && <SaveButton slug={slug} title={title} />}
        </div>
      </div>
    </article>
  );
}
