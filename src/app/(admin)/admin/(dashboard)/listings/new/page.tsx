import type { Metadata } from "next";
import Link from "next/link";
import { ListingForm } from "@/components/admin/listing-form";
import { PageHeader } from "@/components/admin/shell";
import { saveListing } from "@/features/admin/listing-actions";
import { requireAdmin } from "@/features/admin/session";

export const metadata: Metadata = { title: "Add a listing" };

export default async function NewListingPage() {
  const { store } = await requireAdmin();
  const communities = await store.communities();
  return (
    <>
      <PageHeader title="Add a listing" intro={<>Save the details first. Photographs and the seller&rsquo;s consent are added on the next page. <Link href="/admin/listings" className="text-link">Back to listings</Link></>} />
      <ListingForm action={saveListing.bind(null, null)} communities={communities} isNew
        initial={{ type: "detached", status: "unavailable", communityId: "", isLuxury: false, showExactAddress: false, isFeatured: false, isPublished: false, isVerified: false }} />
    </>
  );
}
