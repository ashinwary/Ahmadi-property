"use client";

import { ListingPicture } from "@/components/property/listing-picture";
import { useEffect, useState } from "react";
import { PropertyCard } from "@/components/property/property-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { PublicProperty } from "@/features/properties/types";
import { keepOnly, useSaved } from "@/features/saved/store";

type Loaded = { asked: string[]; homes: PublicProperty[] };

export function SavedHomes() {
  const saved = useSaved();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Removing a home needs no new request. Only an unknown one does.
  const missing = saved?.some((slug) => !loaded?.asked.includes(slug)) ?? false;
  const wanted = saved?.join(",") ?? "";

  useEffect(() => {
    if (!missing) return;
    const stop = new AbortController();
    fetch(`/api/saved-homes?homes=${encodeURIComponent(wanted)}`, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(({ homes }: { homes: PublicProperty[] }) => { setLoaded({ asked: wanted.split(","), homes }); setFailed(false); })
      .catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => stop.abort();
  }, [missing, wanted, attempt]);

  if (saved?.length === 0) {
    return (
      <div className="min-h-64 py-10">
        <p className="max-w-[48ch] text-lead">You have not saved any homes yet. Press Save on a home to keep it here.</p>
        <div className="mt-7"><ButtonLink href="/properties">Explore Properties</ButtonLink></div>
      </div>
    );
  }
  if (failed && missing) {
    return (
      <div className="max-w-[60ch] py-10">
        <Notice kind="error" title="Your saved homes could not be loaded">They are still saved in this browser.</Notice>
        <div className="mt-5"><Button look="outline" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</Button></div>
      </div>
    );
  }
  if (!saved || !loaded || missing) return <p role="status" className="min-h-64 py-10 text-slate">Loading your saved homes</p>; // same height as the empty list: nothing below jumps

  const homes = saved.flatMap((slug) => loaded.homes.filter((home) => home.slug === slug));
  const gone = saved.length - homes.length;
  return (
    <>
      {gone > 0 && (
        <div className="mb-10 max-w-[60ch]">
          <Notice kind="info" title={`${gone} saved ${gone === 1 ? "home is" : "homes are"} no longer advertised`}>
            <Button look="outline" className="mt-3" onClick={() => keepOnly(homes.map(({ slug }) => slug))}>Remove from my list</Button>
          </Notice>
        </div>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-12">
        {homes.map((home) => <li key={home.slug}><PropertyCard property={home} image={<ListingPicture property={home} />} headingLevel="h2" /></li>)}
      </ul>
    </>
  );
}
