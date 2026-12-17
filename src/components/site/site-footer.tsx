import Link from "next/link";
import { SavedLink } from "@/components/property/saved-link";
import { ContactDetails } from "./contact-details";
import { IdentityMark } from "./identity-mark";
import { mapCredit } from "./region-map";
import { identity } from "@/config/identity";
import { mainNavigation, policyNavigation, socialLinks } from "@/config/navigation";
import { regions } from "@/data/places";

const link = "inline-flex min-h-9 items-center hover:underline hover:underline-offset-4";

function Column({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return <div className={`min-w-0 ${className}`}><h2 className="mb-3 text-h3 wrap-anywhere">{title}</h2>{children}</div>;
}

export function SiteFooter() {
  return (
    <footer className="on-navy">
      <div className="shell py-16 lg:py-20">
        <p className="font-serif text-h2 text-ivory">{identity.positioning}</p>
        <div className="mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <IdentityMark tone="navy" />
            <p className="mt-5">{identity.agentName}<br />{identity.agentTitle}</p>
            <div className="mt-3"><ContactDetails /></div>
            {/* Social pages open in a new tab, like WhatsApp, so the visitor keeps their place here. */}
            <ul className="mt-3 flex flex-wrap gap-x-6" aria-label="Follow us">
              {socialLinks.map(({ href, label }) => <li key={href}><a className={link} href={href} target="_blank" rel="noopener noreferrer">{label}</a></li>)}
            </ul>
          </div>
          <Column title="Explore">
            <ul className="columns-2 gap-6 sm:columns-1">{mainNavigation.map(({ href, label }) => <li key={href}><Link className={link} href={href}>{label}</Link></li>)}<li><SavedLink className={link} /></li></ul>
          </Column>
          {/* On phones the footer shows only contact details and the main pages (owner's choice, Phase 15). */}
          <Column title="Areas we cover" className="hidden sm:block">
            <ul className="columns-[10rem] gap-6">
              {regions.map(({ slug, name }) => <li key={slug}><Link className={link} href={`/communities/${slug}`}>{name}</Link></li>)}
            </ul>
          </Column>
        </div>
        <div className="mt-16 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-slate pt-6 text-small text-mist">
          <p className="max-w-[70ch]">{mapCredit}</p>
          <ul className="flex flex-wrap gap-x-6">
            {policyNavigation.map(({ href, label }) => <li key={href}><Link className={link} href={href}>{label}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
