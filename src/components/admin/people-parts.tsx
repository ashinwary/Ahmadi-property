"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionResult } from "@/features/admin/session";
import { CheckField, Outcome, Submit } from "./form-bits";

type Action = (state: ActionResult, form: FormData) => Promise<ActionResult>;

/** A choice of status and a button, used for leads and appointments. */
export function StatusForm({ action, label, options, current, compact = false }: {
  action: Action; label: string; options: Record<string, string>; current: string; compact?: boolean;
}) {
  const [result, submit] = useActionState(action, undefined);
  return (
    <form action={submit} className={`flex flex-col gap-3 ${compact ? "" : "max-w-sm"}`}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <SelectField label={label} name="status" defaultValue={current}>
            {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </SelectField>
        </div>
        <Submit busy="Saving…" look="outline">Save</Submit>
      </div>
      <div aria-live="polite"><Outcome result={result} /></div>
    </form>
  );
}

export function NoteForm({ action }: { action: Action }) {
  const [result, submit] = useActionState(action, undefined);
  const values = result?.done ? {} : result?.values ?? {};
  return (
    <form action={submit} key={JSON.stringify(result ?? {})} className="flex flex-col gap-5 border border-grey bg-white p-5 sm:p-6" noValidate>
      <Outcome result={result} />
      <TextArea label="Note" name="body" defaultValue={values.body} rows={4} maxLength={4000} required
        help="What was said or agreed. Record facts, not opinions about the person." />
      <TextField label="Follow up on" name="followUpAt" type="date" defaultValue={values.followUpAt} optional className="max-w-[14rem]" />
      <Submit busy="Saving…" className="self-start">Add note</Submit>
    </form>
  );
}

export function TestimonialForm({ action, initial }: { action: Action; initial: Record<string, string | boolean> }) {
  const [result, submit] = useActionState(action, undefined);
  const values: Record<string, string | boolean> = result?.values ? { ...result.values, isPublished: result.values.isPublished === "on" } : initial;
  const field = (name: string) => ({ name, defaultValue: String(values[name] ?? ""), error: result?.errors?.[name] });
  return (
    <form action={submit} key={JSON.stringify(values)} className="flex flex-col gap-5 border border-grey bg-white p-5 sm:p-6" noValidate>
      <Outcome result={result} />
      <TextField label="Client name as approved" {...field("clientDisplayName")} required maxLength={80} help="For example: Sarah M., Whitby." />
      <TextArea label="Their words" {...field("quote")} rows={5} required maxLength={1200} help="Exactly as the client approved them. Do not edit or combine quotes." />
      <TextField label="Where the written consent is kept" {...field("consentReference")} optional help="Required before publishing." />
      <TextField label="Consent ends" type="date" {...field("consentExpiresAt")} optional className="max-w-[14rem]" help="The testimonial disappears from the site after this day." />
      <CheckField name="isPublished" label="Show on the website" defaultChecked={values.isPublished === true} error={result?.errors?.isPublished} />
      <Submit busy="Saving…" className="self-start">Save testimonial</Submit>
    </form>
  );
}

export function InviteForm({ action }: { action: Action }) {
  const [result, submit] = useActionState(action, undefined);
  const values = result?.done ? {} : result?.values ?? {};
  const field = (name: string) => ({ name, defaultValue: values[name] ?? "", error: result?.errors?.[name] });
  return (
    <form action={submit} key={JSON.stringify(result ?? {})} className="grid gap-5 border border-grey bg-white p-5 sm:grid-cols-2 sm:p-6" noValidate>
      <div className="sm:col-span-2"><Outcome result={result} /></div>
      <TextField label="Email" type="email" {...field("email")} required autoComplete="off" />
      <TextField label="Name colleagues will see" {...field("displayName")} required />
      <SelectField label="Role" {...field("role")} required help="Staff manage listings, leads and testimonials. Owners also manage admins and can delete records.">
        <option value="staff">Staff</option>
        <option value="owner">Owner</option>
      </SelectField>
      <Submit busy="Sending…" className="self-end justify-self-start">Send invitation</Submit>
    </form>
  );
}

export function AdminAccessForm({ action, role, active, self }: { action: Action; role: string; active: boolean; self: boolean }) {
  const [result, submit] = useActionState(action, undefined);
  if (self) return <p className="text-slate">You</p>;
  return (
    <form action={submit} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-small font-medium text-navy">Role
          <select name="role" defaultValue={role} className="min-h-11 rounded-control border border-outline bg-white px-3 text-body font-normal text-charcoal">
            <option value="staff">Staff</option><option value="owner">Owner</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-small font-medium text-navy">Access
          <select name="access" defaultValue={active ? "active" : "removed"} className="min-h-11 rounded-control border border-outline bg-white px-3 text-body font-normal text-charcoal">
            <option value="active">Active</option><option value="removed">Removed</option>
          </select>
        </label>
        <Submit busy="Saving…" look="outline" className="min-h-11">Save</Submit>
      </div>
      <div aria-live="polite"><Outcome result={result} /></div>
    </form>
  );
}

/** Two steps, so nothing is deleted by one stray click. */
export function ConfirmDelete({ action, what, consequence }: { action: () => Promise<void>; what: string; consequence: string }) {
  return (
    <details className="border border-error/40 bg-white p-5 sm:p-6">
      <summary className="cursor-pointer font-medium text-error">Delete {what}</summary>
      <p className="mt-3 max-w-[60ch]">{consequence}</p>
      <form action={action} className="mt-4">
        <Button type="submit" className="border-error bg-error text-white hover:bg-error/90">Delete permanently</Button>
      </form>
    </details>
  );
}
