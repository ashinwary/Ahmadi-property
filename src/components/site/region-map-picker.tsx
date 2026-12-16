"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

export type MapPlace = {
  slug: string; name: string; parent: string | null; at: [number, number]; path: string | null;
  /** The name as drawn on the map, one entry per line. Defaults to labelLines(name). */
  label?: string[];
  /** Where the button under the map leads. */
  link: { href: string; label: string };
};

// Nudges, in map units, that keep names inside their own boundaries.
export const labelShift: Record<string, [number, number]> = {
  pickering: [-14, -14], ajax: [2, 6], whitby: [12, 62], oshawa: [-2, 6], clarington: [0, -20], toronto: [0, 34], "richmond-hill": [3, 16],
  cambridge: [-11, -21], "north-dumfries": [-28, 16], "east-zorra-tavistock": [-14, 4], milton: [0, 36],
};

type Props = {
  places: MapPlace[]; viewBox: string; regionName: string; listLabel?: string; withLinks: boolean; children: ReactNode;
  /** Labels are sized for the Durham map. A wider map needs larger ones to read the same. */
  labelScale?: number;
};

export function RegionMapPicker({ places, viewBox, regionName, listLabel, withLinks, labelScale = 1, children }: Props) {
  const [selected, setSelected] = useState(places[0]?.slug);
  const [seen, setSeen] = useState(false);
  const figure = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!figure.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.15 });
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);

  const areas = places.filter((place) => place.path);
  const points = places.filter((place) => !place.path);
  const current = places.find((place) => place.slug === selected);
  const parent = places.find((place) => place.slug === current?.parent);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12" data-seen={seen}>
      <div className="order-2 lg:order-1 lg:col-span-4">
        <p className="text-h2 font-serif" aria-live="polite">{current?.name}</p>
        <p className="min-h-7 text-mist">{parent ? `Part of ${parent.name}` : regionName}</p>
        {/* The buttons are the accessible control. The drawing repeats them for mouse and touch. */}
        <ul className="mt-6 grid grid-cols-2 gap-x-6" aria-label={listLabel ?? `Places in ${regionName}`}>
          {places.map((place) => (
            <li key={place.slug}>
              <button type="button" aria-pressed={place.slug === selected} onClick={() => setSelected(place.slug)}
                className="flex min-h-11 w-full items-center gap-2 border-b border-slate text-left hover:text-gold aria-pressed:border-gold aria-pressed:font-semibold aria-pressed:text-gold">
                {place.name}
              </button>
            </li>
          ))}
        </ul>
        {withLinks && current && (
          <div className="mt-8"><ButtonLink look="main-on-navy" href={current.link.href}>{current.link.label}</ButtonLink></div>
        )}
      </div>
      <div ref={figure} className="order-1 lg:order-2 lg:col-span-8">
        <svg viewBox={viewBox} className="map-figure mx-auto block max-h-[46rem] w-full" aria-hidden="true"
          style={{ "--label-scale": labelScale } as React.CSSProperties}>
          {children}
          {areas.map((place) => (
            <path key={place.slug} d={place.path ?? ""} className="map-area" data-place={place.slug}
              data-selected={place.slug === selected} onClick={() => setSelected(place.slug)} />
          ))}
          {areas.map((place) => (
            <AreaLabel key={place.slug} place={place} selected={place.slug === selected} />
          ))}
          {points.map((place) => (
            <g key={place.slug} onClick={() => setSelected(place.slug)} className="cursor-pointer">
              <circle cx={place.at[0]} cy={place.at[1]} r="22" fill="transparent" />
              <circle cx={place.at[0]} cy={place.at[1]} r={place.slug === selected ? 10 : 5}
                fill={place.slug === selected ? "#c5a46d" : "#faf9f6"} stroke="#101d2c" strokeWidth="2" />
              <PointLabel place={place} onLight={place.parent === selected} />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/**
 * Long town names go on two lines, split at the space or hyphen nearest the middle, so they stay inside small
 * boundaries: "Richmond Hill", "East Zorra-Tavistock". A split is skipped if it would leave a stub such as "St.".
 */
export function labelLines(name: string): string[] {
  if (name.length < 13) return [name];
  const breaks = [...name.matchAll(/[ -]/g)].map((match) => match.index!);
  const middle = name.length / 2;
  const at = breaks.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  if (at === undefined) return [name];
  const first = name.slice(0, name[at] === "-" ? at + 1 : at), second = name.slice(at + 1);
  return first.replace(/-$/, "").length < 4 || second.length < 4 ? [name] : [first, second];
}

function AreaLabel({ place, selected }: { place: MapPlace; selected: boolean }) {
  const [dx, dy] = labelShift[place.slug] ?? [0, 0];
  const x = place.at[0] + dx;
  const lines = place.label ?? labelLines(place.name);
  return (
    <text x={x} y={place.at[1] + dy} className="map-label" data-selected={selected}>
      {lines.map((line, index) => <tspan key={line} x={x} dy={index * 18}>{line}</tspan>)}
    </text>
  );
}

function PointLabel({ place, onLight }: { place: MapPlace; onLight: boolean }) {
  const beside = place.slug === "bowmanville";
  return (
    <text x={place.at[0] + (beside ? 14 : place.slug === "brooklin" ? -5 : 0)} y={place.at[1] + (beside ? 4 : -14)} className="map-label map-label-minor"
      data-selected={onLight} style={beside ? { textAnchor: "start" } : undefined}>
      {place.name}
    </text>
  );
}
