"use client";

import { useActionState } from "react";
import { SelectField, TextField } from "@/components/ui/fields";
import type { ActionResult } from "@/features/admin/session";
import { consentKinds } from "@/features/admin/store";
import { Outcome, Submit } from "./form-bits";
import { shrinkPhoto } from "./shrink-photo";

type Action = (state: ActionResult, form: FormData) => Promise<ActionResult>;

export function PhotoUpload({ action }: { action: Action }) {
  // Large photographs are made smaller here, before they are sent: the hosting refuses anything over 4.5 MB.
  const [result, submit] = useActionState(async (state: ActionResult, form: FormData): Promise<ActionResult> => {
    const photo = form.get("photo");
    if (photo instanceof File && photo.size > 0) {
      const smaller = await shrinkPhoto(photo);
      if ("error" in smaller) return { error: smaller.error };
      form.set("photo", smaller.file);
    }
    return action(state, form);
  }, undefined);
  return (
    <form action={submit} key={result?.done ?? "upload"} className="flex flex-col gap-5 border border-grey bg-white p-5 sm:p-6" noValidate>
      <h3 className="text-h3">Add a photograph</h3>
      <Outcome result={result} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="photo" className="font-medium text-navy">Photograph</label>
        <p id="photo-help" className="text-small text-slate">JPEG, PNG or WebP, up to 15 MB and at least 1200 pixels on its longer side. Location and camera details are removed automatically.</p>
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required aria-describedby="photo-help"
          className="min-h-12 w-full border border-outline bg-white px-3 py-2.5 file:mr-4 file:border file:border-navy file:bg-ivory file:px-3 file:py-1.5 file:font-medium file:text-navy" />
      </div>
      <TextField label="Description" name="alt" required maxLength={300}
        help="What the photograph shows, for people who cannot see it. For example: Kitchen with a white island and two windows." />
      <Submit busy="Uploading…" className="self-start">Upload photograph</Submit>
    </form>
  );
}

export function PhotoControls({ change, describe, alt, first, last, isCover }: {
  change: Action; describe: Action; alt: string; first: boolean; last: boolean; isCover: boolean;
}) {
  const [changed, submitChange] = useActionState(change, undefined);
  const [described, submitDescription] = useActionState(describe, undefined);
  return (
    <div className="flex flex-col gap-4">
      <form action={submitDescription} className="flex flex-col gap-3">
        <Outcome result={described} />
        <TextField label="Description" name="alt" defaultValue={alt} maxLength={300} required />
        <Submit busy="Saving…" look="outline" className="self-start">Save description</Submit>
      </form>
      <form action={submitChange} className="flex flex-col gap-3">
        <Outcome result={changed} />
        <div className="flex flex-wrap gap-2">
          {!isCover && <Submit busy="Working…" look="outline" name="change" value="cover">Make cover</Submit>}
          {!first && <Submit busy="Working…" look="outline" name="change" value="earlier">Move earlier</Submit>}
          {!last && <Submit busy="Working…" look="outline" name="change" value="later">Move later</Submit>}
          <Submit busy="Working…" look="outline" name="change" value="remove" className="text-error">Remove</Submit>
        </div>
      </form>
    </div>
  );
}

/** Two steps, because it can take the listing off the website and cannot be undone. */
export function WithdrawConsent({ action }: { action: (state: ActionResult) => Promise<ActionResult> }) {
  const [result, submit] = useActionState(action, undefined);
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-error underline underline-offset-4">Withdraw</summary>
      <form action={submit} className="flex max-w-[34ch] flex-col gap-3 py-2">
        <Outcome result={result} />
        <p className="text-small">If no other consent covers this listing, it leaves the website at once. This cannot be undone; record a new consent instead.</p>
        <Submit busy="Withdrawing…" look="outline" className="self-start text-error">Withdraw this consent</Submit>
      </form>
    </details>
  );
}

export function ConsentForm({ action }: { action: Action }) {
  const [result, submit] = useActionState(action, undefined);
  const values = result?.done ? {} : result?.values ?? {};
  const field = (name: string) => ({ name, defaultValue: values[name] ?? "", error: result?.errors?.[name] });
  return (
    <form action={submit} key={JSON.stringify(result ?? {})} className="grid gap-5 border border-grey bg-white p-5 sm:grid-cols-2 sm:p-6" noValidate>
      <h3 className="text-h3 sm:col-span-2">Record a consent</h3>
      <div className="sm:col-span-2"><Outcome result={result} /></div>
      <SelectField label="What it allows" {...field("kind")} required>
        <option value="">Choose</option>
        {Object.entries(consentKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <SelectField label="Given by" {...field("party")} required>
        <option value="">Choose</option>
        <option value="seller">Seller</option>
        <option value="buyer">Buyer</option>
      </SelectField>
      <TextField label="Starts" type="date" {...field("effectiveAt")} required />
      <TextField label="Ends" type="date" {...field("expiresAt")} optional />
      <div className="sm:col-span-2">
        <TextField label="Where the signed document is kept" {...field("documentReference")} required
          help="For example: Listing agreement 2026-114, signed Dec 2, in the brokerage file." />
      </div>
      <Submit busy="Saving…" className="self-start">Record consent</Submit>
    </form>
  );
}

