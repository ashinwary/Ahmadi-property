import type { Metadata } from "next";
import { AdminAccessForm, InviteForm } from "@/components/admin/people-parts";
import { PageHeader, TableFrame } from "@/components/admin/shell";
import { inviteAdmin, updateAdmin } from "@/features/admin/people-actions";
import { requireAdmin } from "@/features/admin/session";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Admins" };

export default async function AdminsPage() {
  const { store, admin } = await requireAdmin({ owner: true });
  const admins = await store.admins();
  return (
    <>
      <PageHeader title="Admins" intro="Everyone who can sign in to this dashboard. Each person has their own login and authenticator app; never share one." />
      <TableFrame label="Admins">
        <thead><tr><th scope="col">Name</th><th scope="col">Since</th><th scope="col">Role and access</th></tr></thead>
        <tbody>
          {admins.map((a) => (
            <tr key={a.id}>
              <td><span className="font-medium text-navy">{a.displayName}</span><p className="text-small text-slate">{a.role === "owner" ? "Owner" : "Staff"}{!a.isActive && ", access removed"}</p></td>
              <td className="whitespace-nowrap text-slate">{formatDate(a.createdAt)}</td>
              <td><AdminAccessForm action={updateAdmin.bind(null, a.id)} role={a.role} active={a.isActive} self={a.id === admin.id} /></td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
      <section aria-labelledby="invite" className="mt-12">
        <h2 id="invite" className="text-h3">Invite an admin</h2>
        <p className="mt-2 mb-5 max-w-[64ch] text-slate">They receive an email to choose a password, then set up an authenticator app at their first sign-in.</p>
        <InviteForm action={inviteAdmin} />
      </section>
    </>
  );
}
