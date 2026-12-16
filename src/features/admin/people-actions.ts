"use server";

import { redirect } from "next/navigation";
import { parseInvite, parseNote, parseTestimonial } from "./forms";
import { inviteLogin, removeLogin, setLoginBlocked } from "./logins";
import { attempt, requireAdmin, typed, type ActionResult } from "./session";
import { siteAddress } from "./site-address";
import { appointmentStatuses, leadStatuses, type AppointmentStatus, type LeadStatus, type Role } from "./store";

export async function setLeadStatus(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const status = String(form.get("status") ?? "");
  if (!(status in leadStatuses)) return { error: "Choose a status." };
  return attempt(async () => {
    await store.setLeadStatus(id, status as LeadStatus);
    return { done: `Status changed to ${leadStatuses[status as LeadStatus]}.` };
  });
}

export async function addNote(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const parsed = parseNote(form);
  if (!parsed.ok) return { error: Object.values(parsed.errors)[0], values: await typed(form) };
  return attempt(async () => {
    await store.addNote(id, parsed.value.body, parsed.value.followUpAt);
    return { done: "Note added." };
  });
}

export async function deleteLead(id: number) {
  const { store } = await requireAdmin({ owner: true });
  await store.deleteLead(id);
  redirect("/admin/leads?deleted=1");
}

export async function setAppointmentStatus(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const status = String(form.get("status") ?? "");
  if (!(status in appointmentStatuses)) return { error: "Choose a status." };
  return attempt(async () => {
    await store.setAppointmentStatus(id, status as AppointmentStatus);
    return { done: `Marked ${appointmentStatuses[status as AppointmentStatus].toLowerCase()}.` };
  });
}

export async function saveTestimonial(id: number | null, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const parsed = parseTestimonial(form);
  if (!parsed.ok) return { error: "The testimonial needs attention.", errors: parsed.errors, values: await typed(form) };
  const result = await attempt(async () => {
    await store.saveTestimonial(id, parsed.value);
  });
  if (result?.error) return { ...result, values: await typed(form) };
  redirect("/admin/testimonials?saved=1");
}

export async function deleteTestimonial(id: number) {
  const { store } = await requireAdmin({ owner: true });
  await store.deleteTestimonial(id);
  redirect("/admin/testimonials?deleted=1");
}

/** The owner invites a colleague: Supabase emails them a link to choose a password, then they set up a code app. */
export async function inviteAdmin(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin({ owner: true });
  const parsed = parseInvite(form);
  if (!parsed.ok) return { error: "The invitation needs attention.", errors: parsed.errors, values: await typed(form) };
  const result = await attempt(async () => {
    const userId = await inviteLogin(parsed.value.email, `${await siteAddress()}/admin/auth/confirm`);
    try {
      await store.addAdmin(userId, parsed.value.displayName, parsed.value.role);
    } catch (error) {
      await removeLogin(userId);
      throw error;
    }
    return { done: `Invitation sent to ${parsed.value.email}.` };
  });
  return result?.error ? { ...result, values: await typed(form) } : result;
}

export async function updateAdmin(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store, admin } = await requireAdmin({ owner: true });
  const role = String(form.get("role") ?? "") as Role;
  const isActive = form.get("access") === "active";
  if (role !== "owner" && role !== "staff") return { error: "Choose a role." };
  if (id === admin.id && (!isActive || role !== "owner")) return { error: "You cannot remove your own owner access. Ask another owner." };
  return attempt(async () => {
    const userId = await store.updateAdmin(id, { role, isActive });
    await setLoginBlocked(userId, !isActive);
    return { done: isActive ? "Saved." : "Access removed. Their sessions have ended." };
  });
}
