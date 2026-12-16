import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/admin/shell";
import { ConfirmDelete, TestimonialForm } from "@/components/admin/people-parts";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { dayFromUntil } from "@/features/admin/forms";
import { deleteTestimonial, saveTestimonial } from "@/features/admin/people-actions";
import { requireAdmin } from "@/features/admin/session";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Testimonials" };

export default async function TestimonialsPage({ searchParams }: PageProps<"/admin/testimonials">) {
  const { store, admin } = await requireAdmin();
  const params = await searchParams;
  const testimonials = await store.testimonials();
  const editing = params.edit === "new" ? "new" : testimonials.find((t) => String(t.id) === params.edit);

  if (editing) {
    const t = editing === "new" ? null : editing;
    return (
      <>
        <PageHeader title={t ? "Edit testimonial" : "Add a testimonial"}
          intro={<>Only real clients&rsquo; words, with their written consent to publish them. <Link href="/admin/testimonials" className="text-link">Back to testimonials</Link></>} />
        <div className="max-w-[44rem]">
          <TestimonialForm action={saveTestimonial.bind(null, t?.id ?? null)} initial={t ? {
            clientDisplayName: t.clientDisplayName, quote: t.quote, consentReference: t.consentReference ?? "",
            consentExpiresAt: t.consentExpiresAt ? dayFromUntil(t.consentExpiresAt) : "", isPublished: t.isPublished,
          } : { isPublished: false }} />
          {t && admin.role === "owner" && (
            <div className="mt-10"><ConfirmDelete action={deleteTestimonial.bind(null, t.id)} what="this testimonial" consequence="It disappears from the website and from this list for good." /></div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Testimonials" intro="Published testimonials appear on the homepage. Never write, edit or combine them."
        actions={<ButtonLink href="/admin/testimonials?edit=new">Add a testimonial</ButtonLink>} />
      {params.saved && <div className="mb-6"><Notice kind="success" title="Testimonial saved." /></div>}
      {params.deleted && <div className="mb-6"><Notice kind="success" title="Testimonial deleted." /></div>}
      {testimonials.length === 0 ? <Empty title="No testimonials yet">Add one when a client has agreed in writing to share their words.</Empty> : (
        <ul className="flex flex-col gap-4">
          {testimonials.map((t) => (
            <li key={t.id} className="border border-grey bg-white p-5">
              <blockquote className="max-w-[64ch] font-serif text-lead text-navy">&ldquo;{t.quote}&rdquo;</blockquote>
              <p className="mt-2">{t.clientDisplayName}</p>
              <p className="mt-3 text-small text-slate">
                {t.isPublished ? <span className="font-semibold text-success">On the website</span> : "Not published"}
                {t.consentExpiresAt && `. Consent ends ${formatDate(new Date(Date.parse(t.consentExpiresAt) - 1).toISOString())}`}.{" "}
                <Link href={`/admin/testimonials?edit=${t.id}`} className="text-link">Edit<span className="sr-only"> the testimonial from {t.clientDisplayName}</span></Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
