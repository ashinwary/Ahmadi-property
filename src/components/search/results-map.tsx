"use client";

import { useState, type ReactNode } from "react";
import { PropertyRow } from "@/components/property/property-card";
import { labelShift } from "@/components/site/region-map-picker";
import type { PublicProperty } from "@/features/properties/types";

export type MapArea = { slug: string; name: string; at: [number, number]; path: string | null };

/** Homes are grouped by community, so the map never points at a particular house. */
export function ResultsMap({ homes, areas, children }: { homes: PublicProperty[]; areas: MapArea[]; children: ReactNode }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const groups = areas.map((area) => {
    const [dx, dy] = area.path ? (labelShift[area.slug] ?? [0, 0]) : [0, 0];
    return { ...area, at: [area.at[0] + dx, area.at[1] + dy] as const, count: homes.filter((home) => home.community === area.slug).length };
  }).filter(({ count }) => count > 0);
  const current = groups.find(({ slug }) => slug === chosen);
  const shown = current ? homes.filter((home) => home.community === current.slug) : homes;

  // Frame the communities that have results, without zooming in so far that the shape of the region is lost.
  const xs = groups.map(({ at }) => at[0]), ys = groups.map(({ at }) => at[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 320) + 240;
  const left = (Math.max(...xs) + Math.min(...xs) - size) / 2, top = (Math.max(...ys) + Math.min(...ys) - size) / 2;
  const radius = Math.min(size * 0.034, 29);

  return (
    <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-seen="true">
      <div className="on-navy self-start p-5 xl:sticky xl:top-28">
        <svg viewBox={`${left} ${top} ${size} ${size}`} className="map-figure block w-full" aria-hidden="true" data-testid="results-map">
          {children}
          {areas.filter(({ path }) => path).map(({ slug, path }) => <path key={slug} d={path ?? ""} className="map-area pointer-events-none" data-selected={slug === chosen} />)}
          {groups.map(({ slug, at, count }) => (
            <g key={slug} className="cursor-pointer" onClick={() => setChosen(slug === chosen ? null : slug)}>
              <circle cx={at[0]} cy={at[1]} r={radius} fill={slug === chosen ? "#c5a46d" : "#faf9f6"} stroke="#101d2c" strokeWidth={radius / 8} />
              <text x={at[0]} y={at[1]} dy="0.35em" textAnchor="middle" fontSize={radius * 1.05} fontWeight="600" fill="#101d2c">{count}</text>
            </g>
          ))}
        </svg>
        <ul className="mt-4 flex flex-wrap gap-x-5" aria-label="Communities with results">
          {[{ slug: null, name: "All", count: homes.length }, ...groups].map(({ slug, name, count }) => (
            <li key={name}>
              <button type="button" aria-pressed={slug === chosen} onClick={() => setChosen(slug)}
                className="min-h-11 border-b border-transparent hover:text-gold aria-pressed:border-gold aria-pressed:font-semibold aria-pressed:text-gold">
                {name} ({count})
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-small text-mist">Homes are grouped by community. Exact locations are not shown.</p>
      </div>
      <div>
        <h3 className="text-h3" aria-live="polite">{current ? `Homes in ${current.name}` : "All matching homes"}</h3>
        <ul className="mt-2">{shown.map((home) => <li key={home.slug} className="border-t border-grey"><PropertyRow property={home} image={null} headingLevel="h4" compact /></li>)}</ul>
      </div>
    </div>
  );
}
