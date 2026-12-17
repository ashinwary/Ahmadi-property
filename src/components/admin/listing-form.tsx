"use client";

import { useActionState, type ReactNode } from "react";
import { SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionResult } from "@/features/admin/session";
import { listingStatuses, propertyTypes } from "@/features/admin/store";
import { CheckField, Outcome, Submit } from "./form-bits";

type Values = Record<string, string | boolean>;

function Group({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="grid gap-x-6 gap-y-5 border-t border-grey pt-6 sm:grid-cols-2">
      <legend className="float-left mb-1 w-full font-serif text-h3 text-navy sm:col-span-2">{title}</legend>
      {intro && <div className="-mt-3 max-w-[64ch] text-slate sm:col-span-2">{intro}</div>}
      {children}
    </fieldset>
  );
}

/**
 * Adds or edits a listing. After a failed save the typed values come back from the server, and the form is
 * redrawn with them, so nothing is lost.
 */
export function ListingForm({ action, initial, communities, isNew }: {
  action: (state: ActionResult, form: FormData) => Promise<ActionResult>;
  initial: Values; communities: { id: number; name: string }[]; isNew: boolean;
}) {
  const [result, submit] = useActionState(action, undefined);
  const values: Values = result?.values
    ? { ...result.values, ...Object.fromEntries(["isLuxury", "showExactAddress", "isFeatured", "isPublished", "isVerified"].map((name) => [name, result.values?.[name] === "on"])) }
    : initial;
  const error = (name: string) => result?.errors?.[name];
  const text = (name: string) => String(values[name] ?? "");
  const on = (name: string) => values[name] === true;
  const field = (name: string) => ({ name, defaultValue: text(name), error: error(name) });

  return (
    <form action={submit} key={JSON.stringify(values)} className="flex flex-col gap-10" noValidate>
      <div className="sticky top-0 z-10 -mx-1 bg-ivory px-1 pt-1" aria-live="polite">
        <Outcome result={result} />
      </div>

      <Group title="The home">
        <TextField label="Title" {...field("title")} required maxLength={160} className="sm:col-span-2"
          help="As it should appear on the site, for example: Renovated family home near Lakeview Park." />
        <TextField label="Web address" {...field("slug")} maxLength={80} optional
          help={isNew ? "Leave blank to make one from the title." : "Changing it breaks links people have saved."} />
        <SelectField label="Property type" {...field("type")} required>
          {Object.entries(propertyTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <SelectField label="Community" {...field("communityId")} required>
          <option value="">Choose a community</option>
          {communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <CheckField name="isLuxury" label="Luxury property" defaultChecked={on("isLuxury")} help="Shows it under Luxury in the property search." />
        <div className="sm:col-span-2">
          <TextArea label="Description" {...field("description")} rows={8} maxLength={8000}
            help="Facts from the listing agreement only. Describe the property, not the people who might buy it." />
        </div>
        <div className="sm:col-span-2">
          <TextArea label="Features" {...field("features")} rows={6} optional help="One per line, for example: Finished basement." />
        </div>
      </Group>

      <Group title="Price and size">
        <TextField label="List price" {...field("listPrice")} inputMode="decimal" required help="In dollars, for example 899000. Shown only while the listing is active or pending." />
        <TextField label="Square feet" {...field("squareFeet")} inputMode="numeric" optional />
        <TextField label="Bedrooms" {...field("bedrooms")} inputMode="numeric" optional />
        <TextField label="Extra bedrooms below grade" {...field("bedroomsExtra")} inputMode="numeric" optional />
        <TextField label="Bathrooms" {...field("bathrooms")} inputMode="decimal" optional help="Halves allowed, for example 2.5." />
        <TextField label="Parking spaces" {...field("parkingSpaces")} inputMode="numeric" optional />
        <TextField label="Lot size" {...field("lotSize")} optional help="As written on the listing, for example 50 × 110 ft." />
      </Group>

      <Group title="Address and position" intro="Kept private unless the seller agreed in writing to show the exact address. Without that, the site shows only the community, and the map position is rounded to about one kilometre.">
        <TextField label="Street address" {...field("streetAddress")} optional autoComplete="off" />
        <TextField label="Postal code" {...field("postalCode")} optional autoComplete="off" />
        <TextField label="Latitude" {...field("latitude")} inputMode="decimal" optional help="For example 43.8971." />
        <TextField label="Longitude" {...field("longitude")} inputMode="decimal" optional help="For example -78.8658." />
        <CheckField name="showExactAddress" label="Show the exact address and position" defaultChecked={on("showExactAddress")}
          error={error("streetAddress")} help="Only with the seller's written agreement." />
      </Group>

      <Group title="Listing record">
        <SelectField label="Status" {...field("status")} required
          help="Changing to Pending, Sold or Leased ends the current advertising permission. Enter new dates if the seller agreed to keep showing it.">
          {Object.entries(listingStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <TextField label="Listing number" {...field("listingReference")} optional help="Exactly as supplied. Never invent one." />
        <TextField label="Listing brokerage" {...field("listingBrokerage")} className="sm:col-span-2"
          help="Required before publishing. RECO requires the brokerage to be named on every listing." optional={false} />
      </Group>

      <Group title="Advertising permission" intro="A listing appears on the public site only when it is published, its details are checked, and today falls within the dates the seller agreed to.">
        <TextField label="Advertise from" type="date" {...field("advertiseFrom")} optional />
        <TextField label="Advertise until" type="date" {...field("advertiseUntil")} optional help="Includes the whole day." />
        <CheckField name="isVerified" label="I have checked these details against the listing agreement" defaultChecked={on("isVerified")} error={error("isVerified")} />
        <CheckField name="isPublished" label="Published" defaultChecked={on("isPublished")}
          help="Needs the brokerage, a cover photograph, and a recorded consent that covers the advertising dates." />
        <CheckField name="isFeatured" label="Feature on the homepage" defaultChecked={on("isFeatured")} help="Active listings only." />
      </Group>

      <div className="flex flex-wrap gap-4 border-t border-grey pt-6">
        <Submit busy="Saving…">{isNew ? "Add listing" : "Save changes"}</Submit>
      </div>
    </form>
  );
}
