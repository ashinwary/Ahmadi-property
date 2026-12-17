import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/admin/listing-form";
import { ConsentForm, PhotoControls, PhotoUpload, WithdrawConsent } from "@/components/admin/listing-parts";
import { ConfirmDelete } from "@/components/admin/people-parts";
import { PageHeader, TableFrame } from "@/components/admin/shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { listingFormValues } from "@/features/admin/forms";
import { addConsent, changePhoto, deleteListing, describePhoto, saveListing, uploadPhoto, withdrawConsent } from "@/features/admin/listing-actions";
import { photoBucket } from "@/features/admin/photos";
import { requireAdmin } from "@/features/admin/session";
import { consentKinds } from "@/features/admin/store";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Edit listing" };

export default async function EditListingPage({ params, searchParams }: PageProps<"/admin/listings/[id]">) {
  const { id: raw } = await params;
  if (!/^\d{1,12}$/.test(raw)) notFound();
  const id = Number(raw);
  const { store, client, admin } = await requireAdmin();
  const [listing, communities] = await Promise.all([store.listing(id), store.communities()]);
  if (!listing) notFound();
  const { created, withdrawn } = await searchParams;

  // Photographs are private files. The dashboard shows them through links that expire after an hour.
  const signed = listing.images.length
    ? (await client.storage.from(photoBucket).createSignedUrls(listing.images.map((i) => i.path.replace(/\.webp$/, "-card.webp")), 3600)).data ?? []
    : [];

  return (
    <>
      <PageHeader title={listing.title}
        intro={<>{listing.isPublic ? "Public on the website." : "Not on the public website."} <Link href="/admin/listings" className="text-link">Back to listings</Link></>}
        actions={listing.isPublic ? <ButtonLink href={`/properties/${listing.slug}`} look="outline" target="_blank">View on the website</ButtonLink> : undefined} />
      {listing.isDemo && <div className="mb-6"><Notice kind="info" title="Demonstration listing">An invented home for development. The live database refuses it.</Notice></div>}
      {created && <div className="mb-6"><Notice kind="success" title="Listing added.">Next, add photographs and record the seller&rsquo;s consent. It stays off the website until it is published.</Notice></div>}

      <ListingForm action={saveListing.bind(null, id)} communities={communities} isNew={false} initial={listingFormValues(listing)} />

      <section id="photos" aria-labelledby="photos-title" className="mt-14 border-t border-grey pt-8">
        <h2 id="photos-title" className="text-h2">Photographs</h2>
        <p className="mt-2 max-w-[64ch] text-slate">The cover appears on listing cards. Photographs are seen only while the listing is public, and disappear from the site the moment it is not.</p>
        {listing.images.length === 0 ? <p className="mt-6">No photographs yet. A published listing needs at least one, for its cover.</p> : (
          <ol className="mt-6 flex flex-col gap-6">
            {listing.images.map((image, index) => (
              <li key={image.id} className="grid gap-5 border border-grey bg-white p-4 sm:grid-cols-[14rem_1fr] sm:p-5">
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={signed[index]?.signedUrl ?? ""} alt={image.alt} width={image.width} height={image.height} className="aspect-[4/3] w-full bg-grey object-cover" />
                  <p className="mt-2 text-small text-slate">{index + 1} of {listing.images.length}{image.isCover && <span className="font-semibold text-navy">, the cover</span>}</p>
                </div>
                <PhotoControls change={changePhoto.bind(null, id, image.id)} describe={describePhoto.bind(null, image.id)} alt={image.alt}
                  first={index === 0} last={index === listing.images.length - 1} isCover={image.isCover} />
              </li>
            ))}
          </ol>
        )}
        <div className="mt-6"><PhotoUpload action={uploadPhoto.bind(null, id)} /></div>
      </section>

      <section id="consents" aria-labelledby="consents-title" className="mt-14 border-t border-grey pt-8">
        <h2 id="consents-title" className="text-h2">Seller consents</h2>
        <p className="mt-2 max-w-[64ch] text-slate">The written permissions behind this listing. Record the consent first, then set the listing&rsquo;s advertising dates within it. A home shown as sold or leased needs a separate consent: from the seller before completion, or from the buyer after it.</p>
        {withdrawn && <div className="mt-4"><Notice kind="success" title="Consent withdrawn.">{withdrawn === "hidden" ? "The listing has left the website." : "The withdrawal is recorded."}</Notice></div>}
        {listing.consents.length > 0 && (
          <div className="mt-6">
            <TableFrame label="Consents">
              <thead><tr><th scope="col">Allows</th><th scope="col">Given by</th><th scope="col">Dates</th><th scope="col">Document</th><th scope="col">Change</th></tr></thead>
              <tbody>
                {listing.consents.map((c) => (
                  <tr key={c.id}>
                    <td>{consentKinds[c.kind]}{c.withdrawnAt && <p className="text-small font-medium text-error">Withdrawn {formatDate(c.withdrawnAt)}</p>}</td>
                    <td>{c.party === "seller" ? "Seller" : "Buyer"}</td>
                    <td className="whitespace-nowrap">{formatDate(c.effectiveAt)} to {c.expiresAt ? formatDate(new Date(Date.parse(c.expiresAt) - 1).toISOString()) : "no end date"}</td>
                    <td>{c.documentReference}</td>
                    <td>{c.withdrawnAt ? "None" : <WithdrawConsent action={withdrawConsent.bind(null, id, c.id)} />}</td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          </div>
        )}
        <div className="mt-6"><ConsentForm action={addConsent.bind(null, id)} /></div>
      </section>

      {admin.role === "owner" && (
        <section aria-label="Delete" className="mt-14 border-t border-grey pt-8"><ConfirmDelete action={deleteListing.bind(null, id)} what="this listing"
          consequence="Deleting removes the listing, its photographs and its consent records for good. To take a listing off the site but keep its record, untick Published or change its status instead." /></section>
      )}
    </>
  );
}
