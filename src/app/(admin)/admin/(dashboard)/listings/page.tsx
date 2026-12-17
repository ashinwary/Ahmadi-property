import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, TableFrame } from "@/components/admin/shell";
import { StatusMark } from "@/components/property/status-mark";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { requireAdmin } from "@/features/admin/session";
import { listingStatuses, propertyTypes } from "@/features/admin/store";
import { formatDate, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Listings" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function ListingsPage({ searchParams }: PageProps<"/admin/listings">) {
  const { store } = await requireAdmin();
  const params = await searchParams;
  const status = one(params.status) in listingStatuses ? one(params.status) : "";
  const q = one(params.q).slice(0, 80);
  const listings = await store.listings({ status, q });

  return (
    <>
      <PageHeader title="Listings" intro="Every listing, published or not. Only listings marked Public appear on the website."
        actions={<ButtonLink href="/admin/listings/new">Add a listing</ButtonLink>} />
      {one(params.deleted) && <div className="mb-6"><Notice kind="success" title="Listing deleted." /></div>}
      <form role="search" aria-label="Filter listings" className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="font-medium text-navy">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Title, community or number" className="min-h-12 w-72 max-w-full rounded-control border border-outline bg-white px-4" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="font-medium text-navy">Status</label>
          <select id="status" name="status" defaultValue={status} className="min-h-12 rounded-control border border-outline bg-white px-4">
            <option value="">Any status</option>
            {Object.entries(listingStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <Button type="submit" look="outline">Show</Button>
      </form>
      {listings.length === 0 ? (
        <Empty title={q || status ? "No listings match" : "No listings yet"}>
          {q || status ? <Link href="/admin/listings" className="text-link">Show all listings</Link> : "Add the first listing once the seller has signed the listing agreement."}
        </Empty>
      ) : (
        <TableFrame label="Listings">
          <caption className="sr-only">Listings, most recently changed first</caption>
          <thead><tr><th scope="col">Listing</th><th scope="col">Status</th><th scope="col">Price</th><th scope="col">On the website</th><th scope="col">Changed</th></tr></thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/admin/listings/${l.id}`} className="font-medium text-navy underline decoration-gold underline-offset-4 hover:decoration-2">{l.title}</Link>
                  <p className="text-small text-slate">{propertyTypes[l.type]}, {l.community}{l.isDemo && " (demonstration)"}</p>
                </td>
                <td><StatusMark status={l.status} /></td>
                <td className="whitespace-nowrap">{formatPrice(l.listPrice)}</td>
                <td>
                  {l.isPublic ? <span className="font-medium text-success">Public</span> : <span className="text-slate">{l.isPublished ? "Hidden" : "Not published"}</span>}
                  {l.endingSoon && l.advertiseUntil && (
                    <p className="text-small font-medium text-bronze">Permission ends {formatDate(new Date(Date.parse(l.advertiseUntil) - 1).toISOString())}</p>
                  )}
                  {l.isPublished && !l.isPublic && <p className="text-small text-slate">Check its dates and status</p>}
                </td>
                <td className="whitespace-nowrap text-slate">{formatDate(l.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}
