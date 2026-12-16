"use client";

import { Button } from "@/components/ui/button";

/** Shown when a dashboard page cannot load, for example if the database is unreachable. No technical detail is shown. */
export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="py-12">
      <h1 className="text-h2">This page could not load</h1>
      <p className="mt-3 max-w-[56ch] text-slate">Something went wrong. Your saved records are not affected. Try again in a moment.</p>
      <div className="mt-6"><Button onClick={() => reset()}>Try again</Button></div>
    </section>
  );
}
