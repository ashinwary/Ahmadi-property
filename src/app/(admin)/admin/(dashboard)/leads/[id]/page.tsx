import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin/shell";
import { ConfirmDelete, NoteForm, StatusForm } from "@/components/admin/people-parts";
import { addNote, deleteLead, setLeadStatus } from "@/features/admin/people-actions";
import { requireAdmin } from "@/features/admin/session";
import { appointmentKinds, appointmentStatuses, leadSources, leadStatuses, leadTypes } from "@/features/admin/store";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { contactMethods } from "@/features/ai/confirmation";

export const metadata: Metadata = { title: "Lead" };

function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[12rem_1fr]">
      {shown.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-medium text-slate">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const yesNo = (value: string) => ({ yes: "Yes", no: "No", in_progress: "In progress", not_stated: "" })[value] ?? value;

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  const { id: raw } = await params;
  if (!/^\d{1,12}$/.test(raw)) notFound();
  const id = Number(raw);
  const { store, admin } = await requireAdmin();
  const lead = await store.lead(id);
  if (!lead) notFound();
  const budget = lead.budgetMin || lead.budgetMax
    ? [lead.budgetMin && formatPrice(lead.budgetMin), lead.budgetMax && formatPrice(lead.budgetMax)].filter(Boolean).join(" to ") : null;

  return (
    <>
      <PageHeader title={lead.fullName}
        intro={<>{leadTypes[lead.type]} lead from {leadSources[lead.source].toLowerCase()}, received {formatDateTime(lead.createdAt)}. <Link href="/admin/leads" className="text-link">Back to leads</Link></>} />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-12">
          {lead.callbackRequested && (
            <p className="border-l-[3px] border-gold bg-white px-5 py-4 font-medium text-navy">
              Callback requested{lead.preferredContact ? ` by ${contactMethods[lead.preferredContact].toLowerCase()}` : ""}. The visitor was told this is a request for a call, not an appointment.
            </p>
          )}
          <section aria-labelledby="contact">
            <h2 id="contact" className="text-h3">Contact</h2>
            <div className="mt-4"><Facts items={[
              ["Email", <a key="e" href={`mailto:${lead.email}`} className="text-link">{lead.email}</a>],
              ["Phone", lead.phone && <a key="p" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="text-link">{lead.phone}</a>],
              ["Prefers", lead.preferredContact && contactMethods[lead.preferredContact]],
              ["About the listing", lead.property && <Link key="l" href={`/admin/listings/${lead.property.id}`} className="text-link">{lead.property.title}</Link>],
            ]} /></div>
          </section>
          <section aria-labelledby="request">
            <h2 id="request" className="text-h3">What they asked</h2>
            <div className="mt-4"><Facts items={[
              ["Message", lead.message && <p key="m" className="whitespace-pre-line">{lead.message}</p>],
              ["Ahmadi AI's summary", lead.aiSummary && <p key="s" className="whitespace-pre-line">{lead.aiSummary} <span className="text-small text-slate">(written by the AI; check it against the conversation)</span></p>],
              ["Area", lead.preferredLocation], ["Timeline", lead.timeline], ["Budget", budget],
              ...(lead.buyer ? [
                ["Property types", lead.buyer.propertyTypes.join(", ")], ["Bedrooms, at least", lead.buyer.bedroomsMin],
                ["Bathrooms, at least", lead.buyer.bathroomsMin], ["Neighbourhood", lead.buyer.neighbourhood],
                ["Mortgage pre-approval", yesNo(lead.buyer.preapproval)], ["Other wishes", lead.buyer.otherPreferences],
              ] as [string, ReactNode][] : []),
              ...(lead.seller ? [
                ["Property address", lead.seller.propertyAddress], ["Property type", lead.seller.propertyType],
                ["Bedrooms", lead.seller.bedrooms], ["Bathrooms", lead.seller.bathrooms], ["Approximate size", lead.seller.approximateSize],
                ["Already listed", yesNo(lead.seller.alreadyListed)], ["Other information", lead.seller.otherInformation],
              ] as [string, ReactNode][] : []),
              ...(lead.rental ? [
                ["Property types", lead.rental.propertyTypes.join(", ")], ["Bedrooms, at least", lead.rental.bedroomsMin],
                ["Monthly rent, up to", lead.rental.monthlyBudgetMax && formatPrice(lead.rental.monthlyBudgetMax)],
                ["Move-in", lead.rental.moveIn], ["Other wishes", lead.rental.otherPreferences],
              ] as [string, ReactNode][] : []),
            ]} /></div>
          </section>
          {lead.appointments.length > 0 && (
            <section aria-labelledby="appointments">
              <h2 id="appointments" className="text-h3">Appointment requests</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {lead.appointments.map((a) => (
                  <li key={a.id} className="border border-grey bg-white p-4">
                    <p className="font-medium text-navy">{appointmentKinds[a.kind]}: {appointmentStatuses[a.status]}</p>
                    {a.preferredTimes && <p>Preferred times: {a.preferredTimes}</p>}
                    <p className="text-small text-slate">Requested {formatDate(a.createdAt)}. <Link href="/admin/appointments" className="text-link">Manage appointments</Link></p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="notes">
            <h2 id="notes" className="text-h3">Notes</h2>
            <div className="mt-4"><NoteForm action={addNote.bind(null, id)} /></div>
            <ol className="mt-6 flex flex-col gap-4">
              {lead.notes.map((n) => (
                <li key={n.id} className="border-l-[3px] border-gold bg-white px-5 py-4">
                  <p className="whitespace-pre-line">{n.body}</p>
                  <p className="mt-2 text-small text-slate">{n.author ?? "A former admin"}, {formatDateTime(n.createdAt)}{n.followUpAt && `. Follow up on ${formatDate(n.followUpAt)}`}</p>
                </li>
              ))}
            </ol>
          </section>
          {lead.conversation && lead.conversation.length > 0 && (
            <section aria-labelledby="conversation">
              <h2 id="conversation" className="text-h3">Conversation with Ahmadi AI</h2>
              <ol className="mt-4 flex flex-col gap-3">
                {lead.conversation.map((m, index) => (
                  <li key={index} className={`max-w-[60ch] p-4 ${m.role === "user" ? "self-end bg-white border border-grey" : "bg-grey/60"}`}>
                    <p className="text-small font-semibold text-slate">{m.role === "user" ? lead.fullName : "Ahmadi AI"}</p>
                    <p className="whitespace-pre-line">{m.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <aside aria-label="Status and consent" className="flex flex-col gap-10">
          <StatusForm action={setLeadStatus.bind(null, id)} label="Status" options={leadStatuses} current={lead.status} />
          <section aria-labelledby="consent">
            <h2 id="consent" className="text-h3">Consent</h2>
            {lead.consents.length === 0 ? <p className="mt-3 text-slate">No consent recorded. Reply only to what they asked.</p> : (
              <ul className="mt-3 flex flex-col gap-3">
                {lead.consents.map((c, index) => (
                  <li key={index} className="text-small">
                    <p className="font-medium text-navy">{c.purpose === "marketing_email" ? "Marketing emails" : c.purpose === "contact_request" ? "Reply to this request" : "Ahmadi AI notice"}{c.withdrawnAt && <span className="text-error">, withdrawn {formatDate(c.withdrawnAt)}</span>}</p>
                    <p className="text-slate">Given {formatDateTime(c.givenAt)} by {c.method.replace(/_/g, " ")}: &ldquo;{c.wording}&rdquo;</p>
                  </li>
                ))}
              </ul>
            )}
            {!lead.consents.some((c) => c.purpose === "marketing_email" && !c.withdrawnAt) && (
              <p className="mt-3 text-small font-medium text-bronze">No consent for marketing emails. Do not add them to newsletters.</p>
            )}
          </section>
          {admin.role === "owner" && (
            <ConfirmDelete action={deleteLead.bind(null, id)} what="this lead"
              consequence="Deleting removes this person's details, notes, appointment requests and Ahmadi AI conversation for good. Use it when they ask to be forgotten, or when their information is no longer needed." />
          )}
        </aside>
      </div>
    </>
  );
}
