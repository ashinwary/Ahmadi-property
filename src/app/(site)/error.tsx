"use client";

import { ContactDetails } from "@/components/site/contact-details";
import { Button, ButtonLink } from "@/components/ui/button";

/** Shown when a page cannot load, for example if the listing database is unreachable. No technical detail is shown. */
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="shell py-20 lg:py-28">
      <h1 className="text-h1">This page could not load</h1>
      <p className="mt-4 max-w-[52ch] text-lead">Something went wrong on our side. Please try again in a moment, or contact us directly.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Button onClick={() => reset()}>Try again</Button>
        <ButtonLink href="/" look="outline">Go to the homepage</ButtonLink>
      </div>
      <div className="mt-10"><ContactDetails /></div>
    </section>
  );
}
