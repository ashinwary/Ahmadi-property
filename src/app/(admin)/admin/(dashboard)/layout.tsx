import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/features/admin/session";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Dashboard" }, robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { admin, store } = await requireAdmin();
  const overview = await store.overview();
  const items = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/listings", label: "Listings" },
    { href: "/admin/leads", label: "Leads", count: overview.newLeads },
    { href: "/admin/appointments", label: "Appointments", count: overview.requestedAppointments },
    { href: "/admin/testimonials", label: "Testimonials" },
    ...(admin.role === "owner" ? [{ href: "/admin/admins", label: "Admins" }, { href: "/admin/activity", label: "Activity log" }] : []),
  ];
  return <AdminShell admin={admin} items={items}>{children}</AdminShell>;
}
