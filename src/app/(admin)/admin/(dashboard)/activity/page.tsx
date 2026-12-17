import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, TableFrame } from "@/components/admin/shell";
import { requireAdmin } from "@/features/admin/session";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Activity log" };

const tables: Record<string, string> = {
  properties: "Listing", property_images: "Listing photograph", property_features: "Listing feature", property_consents: "Listing consent",
  leads: "Lead", lead_notes: "Lead note", appointment_requests: "Appointment", testimonials: "Testimonial", admin_users: "Admin",
  site_settings: "Setting", communities: "Community", community_facts: "Community fact", pages: "Page", consent_records: "Consent record",
  newsletter_subscribers: "Subscriber", buyer_requirements: "Buyer requirements", seller_details: "Seller details", ai_conversations: "Ahmadi AI conversation",
};
const actions: Record<string, string> = { insert: "Added", update: "Changed", delete: "Deleted" };

/** Who changed what and when. It records which fields changed, never their contents. */
export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  const { store } = await requireAdmin({ owner: true });
  const { from } = await searchParams;
  const offset = typeof from === "string" && /^\d{1,7}$/.test(from) ? Number(from) : 0;
  const rows = await store.activity(offset);
  return (
    <>
      <PageHeader title="Activity log" intro="Every change made in the dashboard. It lists the fields that changed, never what they contained." />
      {rows.length === 0 ? <Empty title="Nothing recorded yet" /> : (
        <TableFrame label="Activity">
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Fields</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatDateTime(r.at)}</td>
                <td>{r.admin ?? <span className="text-slate">System or a former admin</span>}</td>
                <td>{actions[r.action] ?? r.action} {(tables[r.table] ?? r.table).toLowerCase()}{r.record && <span className="text-slate"> #{r.record}</span>}</td>
                <td className="text-small text-slate">{r.fields.map((f) => f.replace(/_/g, " ")).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
      <div className="mt-6 flex gap-6">
        {offset > 0 && <Link href={offset > 100 ? `/admin/activity?from=${offset - 100}` : "/admin/activity"} className="text-link">Newer</Link>}
        {rows.length === 100 && <Link href={`/admin/activity?from=${offset + 100}`} className="text-link">Older</Link>}
      </div>
    </>
  );
}
