import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/admin/shell";
import { StatusForm } from "@/components/admin/people-parts";
import { setAppointmentStatus } from "@/features/admin/people-actions";
import { requireAdmin } from "@/features/admin/session";
import { appointmentKinds, appointmentStatuses } from "@/features/admin/store";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Appointments" };

export default async function AppointmentsPage({ searchParams }: PageProps<"/admin/appointments">) {
  const { store } = await requireAdmin();
  const { status: raw } = await searchParams;
  const status = typeof raw === "string" && raw in appointmentStatuses ? raw : "";
  const appointments = await store.appointments({ status });
  return (
    <>
      <PageHeader title="Appointments"
        intro="Viewing and consultation requests. A request is not a booking until you confirm a time with the person, by phone or email." />
      <nav aria-label="Filter appointments" className="mb-6 flex flex-wrap gap-x-6 gap-y-2">
        {[["", "All"], ...Object.entries(appointmentStatuses)].map(([value, label]) => (
          <Link key={value} href={value ? `/admin/appointments?status=${value}` : "/admin/appointments"} aria-current={status === value ? "page" : undefined}
            className={`min-h-11 content-center border-b-2 ${status === value ? "border-gold font-semibold text-navy" : "border-transparent text-slate hover:text-navy"}`}>{label}</Link>
        ))}
      </nav>
      {appointments.length === 0 ? (
        <Empty title={status ? `No ${appointmentStatuses[status as keyof typeof appointmentStatuses].toLowerCase()} appointments` : "No appointment requests yet"} />
      ) : (
        <ul className="flex flex-col gap-4">
          {appointments.map((a) => (
            <li key={a.id} className="grid gap-5 border border-grey bg-white p-5 md:grid-cols-[1fr_auto] md:items-start">
              <div>
                <p className="font-serif text-h3 text-navy">{appointmentKinds[a.kind]} with <Link href={`/admin/leads/${a.leadId}`} className="underline decoration-gold underline-offset-4 hover:decoration-2">{a.fullName}</Link></p>
                {a.property && <p>About {a.property}</p>}
                {a.preferredTimes && <p>Preferred times: {a.preferredTimes}</p>}
                <p className="text-small text-slate">Requested {formatDate(a.createdAt)}</p>
              </div>
              <StatusForm action={setAppointmentStatus.bind(null, a.id)} label="Status" options={appointmentStatuses} current={a.status} compact />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
