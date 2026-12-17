"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/fields";
import { priceSteps, readParams, searchHref, statusChoices, typeChoices, type Criteria, type View } from "@/features/properties/criteria";
import { formatPrice } from "@/lib/format";

type Group = { label: string; places: { slug: string; name: string }[] };

/** An ordinary form: without JavaScript it still works, with a longer web address. */
export function Filters({ criteria, view, groups, count }: { criteria: Criteria; view: View; groups: Group[]; count: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { q, location, minPrice, maxPrice, type, beds, baths, status, sort } = criteria;
  // A price typed into the address, or by Ahmadi AI, may not be one of our steps.
  const prices = (chosen?: number) => [...new Set([...priceSteps, ...(chosen ? [chosen] : [])])].sort((a, b) => a - b);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value)]));
    router.push(searchHref(readParams(values).criteria, view), { scroll: false });
    setOpen(false);
  }

  return (
    <form action="/properties" role="search" aria-label="Filter properties" onSubmit={submit}>
      <button type="button" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center justify-between border border-navy px-5 font-medium text-navy lg:hidden">
        Filters{count > 0 && ` (${count})`}<span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div id="filters" className={`${open ? "" : "max-lg:hidden"} max-lg:mt-5`}>
        {/* The key refills the fields when a filter is removed elsewhere. The button stays put, so it keeps focus. */}
        <div key={searchHref(criteria)} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <TextField label="Keyword" name="q" type="search" defaultValue={q} maxLength={80} help="For example garage or workshop" />
          <SelectField label="Location" name="location" defaultValue={location ?? ""}>
            <option value="">All communities</option>
            {groups.map(({ label, places }) => <optgroup key={label} label={label}>{places.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</optgroup>)}
          </SelectField>
          <SelectField label="Price from" name="min_price" defaultValue={minPrice ?? ""}>
            <option value="">Any price</option>{prices(minPrice).map((price) => <option key={price} value={price}>{formatPrice(price)}</option>)}
          </SelectField>
          <SelectField label="Price up to" name="max_price" defaultValue={maxPrice ?? ""}>
            <option value="">Any price</option>{prices(maxPrice).map((price) => <option key={price} value={price}>{formatPrice(price)}</option>)}
          </SelectField>
          <SelectField label="Property type" name="type" defaultValue={type ?? ""}>
            <option value="">Any type</option>{Object.entries(typeChoices).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
          <SelectField label="Bedrooms" name="beds" defaultValue={beds ?? ""}>
            <option value="">Any</option>{[1, 2, 3, 4, 5, ...(beds && beds > 5 ? [beds] : [])].map((n) => <option key={n} value={n}>{n} or more</option>)}
          </SelectField>
          <SelectField label="Bathrooms" name="baths" defaultValue={baths ?? ""}>
            <option value="">Any</option>{[1, 2, 3, 4, ...(baths && baths > 4 ? [baths] : [])].map((n) => <option key={n} value={n}>{n} or more</option>)}
          </SelectField>
          <SelectField label="Status" name="status" defaultValue={status}>
            {Object.entries(statusChoices).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
        </div>
        <input type="hidden" name="sort" value={sort} /><input type="hidden" name="view" value={view} />
        <Button type="submit" className="mt-6 w-full">Show homes</Button>
      </div>
    </form>
  );
}

export function SortMenu({ criteria, view, choices }: { criteria: Criteria; view: View; choices: Record<string, string> }) {
  const router = useRouter();
  return (
    <label className="flex min-w-0 flex-wrap items-center gap-x-3">
      <span className="text-small font-medium text-navy">Sort</span>
      <select value={criteria.sort} className="min-h-11 max-w-full min-w-0 rounded-control border border-outline bg-white px-3 text-charcoal"
        onChange={(event) => router.push(searchHref({ ...criteria, sort: event.target.value as Criteria["sort"] }, view), { scroll: false })}>
        {Object.entries(choices).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}
