import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, TableFrame } from "@/components/admin/shell";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { requireAdmin } from "@/features/admin/session";
import { leadSources, leadStatuses, leadTypes } from "@/features/admin/store";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Leads" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  const { store } = await requireAdmin();
  const params = await searchParams;
  const status = one(params.status) in leadStatuses ? one(params.status) : "";
  const type = one(params.type) in leadTypes ? one(params.type) : "";
  const due = one(params.due) === "1" ? "1" : "";
  const q = one(params.q).slice(0, 80);
  const leads = await store.leads({ status, type, q, due });
  const filtered = Boolean(status || type || q || due);

  return (
    <>
      <PageHeader title={due ? "Follow-ups due" : "Leads"}
        intro="People who asked to be contacted, from the website forms and Ahmadi AI. Contact them only about what they asked for." />
      {one(params.deleted) && <div className="mb-6"><Notice kind="success" title="Lead deleted, with its notes and conversation." /></div>}
      <form role="search" aria-label="Filter leads" className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="font-medium text-navy">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, email or phone" className="min-h-12 w-64 max-w-full rounded-control border border-outline bg-white px-4" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="font-medium text-navy">Status</label>
          <select id="status" name="status" defaultValue={status} className="min-h-12 rounded-control border border-outline bg-white px-4">
            <option value="">Any status</option>
            {Object.entries(leadStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="type" className="font-medium text-navy">Type</label>
          <select id="type" name="type" defaultValue={type} className="min-h-12 rounded-control border border-outline bg-white px-4">
            <option value="">Any type</option>
            {Object.entries(leadTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {due && <input type="hidden" name="due" value="1" />}
        <Button type="submit" look="outline">Show</Button>
        {filtered && <Link href="/admin/leads" className="text-link min-h-12 content-center">Clear</Link>}
      </form>
      {leads.length === 0 ? (
        <Empty title={filtered ? "No leads match" : "No leads yet"}>
          {filtered ? <Link href="/admin/leads" className="text-link">Show all leads</Link>
            : "Leads arrive here from the contact and consultation forms, viewing requests and Ahmadi AI."}
        </Empty>
      ) : (
        <TableFrame label="Leads">
          <caption className="sr-only">Leads, newest first</caption>
          <thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Follow up</th><th scope="col">Received</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/admin/leads/${l.id}`} className="font-medium text-navy underline decoration-gold underline-offset-4 hover:decoration-2">{l.fullName}</Link>
                  <p className="text-small text-slate">{leadSources[l.source]}{l.property && `, about ${l.property}`}</p>
                  {l.callbackRequested && <p className="text-small font-semibold text-bronze">Callback requested</p>}
                </td>
                <td>{leadTypes[l.type]}</td>
                <td className={l.status === "new" ? "font-semibold text-navy" : ""}>{leadStatuses[l.status]}</td>
                <td className="whitespace-nowrap">
                  {l.nextFollowUp ? <span className={l.isDue ? "font-semibold text-bronze" : ""}>{formatDate(l.nextFollowUp)}</span> : <span className="text-slate">None</span>}
                </td>
                <td className="whitespace-nowrap text-slate">{formatDate(l.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}
