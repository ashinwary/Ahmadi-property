import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/shell";
import { ButtonLink } from "@/components/ui/button";
import { requireAdmin } from "@/features/admin/session";

export const metadata: Metadata = { title: "Overview" };

/** What needs attention today, each figure linking to the list behind it. */
export default async function OverviewPage() {
  const { admin, store } = await requireAdmin();
  const o = await store.overview();
  const tasks = [
    { count: o.newLeads, one: "new lead to contact", many: "new leads to contact", href: "/admin/leads?status=new" },
    { count: o.followUpsDue, one: "follow-up due", many: "follow-ups due", href: "/admin/leads?due=1" },
    { count: o.requestedAppointments, one: "appointment request to answer", many: "appointment requests to answer", href: "/admin/appointments?status=requested" },
    { count: o.endingSoon, one: "listing whose advertising permission ends within 14 days", many: "listings whose advertising permission ends within 14 days", href: "/admin/listings" },
  ];
  const waiting = tasks.filter((task) => task.count > 0);
  return (
    <>
      <PageHeader title={`Hello, ${admin.displayName}`} actions={<ButtonLink href="/admin/listings/new">Add a listing</ButtonLink>} />
      <section aria-labelledby="attention">
        <h2 id="attention" className="text-h3">Needs attention</h2>
        {waiting.length === 0 ? (
          <p className="mt-3 text-slate">Nothing is waiting. New leads and appointment requests will appear here.</p>
        ) : (
          <ul className="mt-4 grid gap-px border border-grey bg-grey sm:grid-cols-2">
            {waiting.map((task) => (
              <li key={task.href} className="bg-white">
                <Link href={task.href} className="flex min-h-24 items-baseline gap-4 px-6 py-5 hover:bg-ivory">
                  <span className="font-serif text-h1 leading-none text-navy">{task.count}</span>
                  <span className="text-charcoal underline decoration-gold underline-offset-4">{task.count === 1 ? task.one : task.many}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="listings" className="mt-12">
        <h2 id="listings" className="text-h3">Listings</h2>
        <p className="mt-3">
          {o.publicListings === 1 ? "1 listing is" : `${o.publicListings} listings are`} on the public site.{" "}
          {o.unpublished > 0 && <>{o.unpublished === 1 ? "1 listing is" : `${o.unpublished} listings are`} not published. </>}
          <Link href="/admin/listings" className="text-link">Manage listings</Link>
        </p>
      </section>
    </>
  );
}
