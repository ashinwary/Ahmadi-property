"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { priceSteps, typeChoices } from "@/features/properties/criteria";
import { formatPrice } from "@/lib/format";

type Group = { label: string; places: { slug: string; name: string }[] };


/** An ordinary form that opens /properties, so the choices end up in the web address. */
export function PropertySearch({ groups, location = "" }: { groups: Group[]; location?: string }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const extra = open ? "" : "max-lg:hidden";
  return (
    <form action="/properties" role="search" aria-label="Property search"
      className="grid items-end gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1.2fr_1.2fr_0.8fr_0.8fr_auto]">
      <Choice label="Location" name="location" className="sm:col-span-2 lg:col-span-1" any="All communities" start={location}>
        {groups.map(({ label, places }) => (
          <optgroup key={label} label={label}>
            {places.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </optgroup>
        ))}
      </Choice>
      <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}
        className="min-h-11 text-left text-bronze underline underline-offset-4 sm:col-span-2 lg:hidden">
        {open ? "Fewer filters" : "More filters"}
      </button>
      <div id={panel} className={`grid gap-x-5 gap-y-4 sm:col-span-2 sm:grid-cols-2 lg:contents ${extra}`}>
        <Choice label="Price up to" name="max_price" any="Any price">
          {priceSteps.map((price) => <option key={price} value={price}>{formatPrice(price)}</option>)}
        </Choice>
        <Choice label="Property type" name="type" any="Any type">
          {Object.entries(typeChoices).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Choice>
        <Choice label="Bedrooms" name="beds" any="Any">
          {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count} or more</option>)}
        </Choice>
        <Choice label="Bathrooms" name="baths" any="Any">
          {[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count} or more</option>)}
        </Choice>
      </div>
      <Button type="submit" className="sm:col-span-2 lg:col-span-1">Search</Button>
    </form>
  );
}

function Choice({ label, name, any, start = "", className = "", children }: { label: string; name: string; any: string; start?: string; className?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="text-small font-medium text-navy">{label}</label>
      <select id={id} name={name} defaultValue={start} className="mt-1 min-h-12 w-full rounded-control border border-outline bg-white px-3 text-charcoal">
        <option value="">{any}</option>
        {children}
      </select>
    </div>
  );
}
