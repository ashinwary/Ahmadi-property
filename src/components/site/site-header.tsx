import Link from "next/link";
import { IdentityMark } from "./identity-mark";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { ButtonLink } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-grey bg-ivory">
      <div className="shell flex items-center justify-between gap-6 py-3">
        <Link href="/" className="min-w-0">
          <IdentityMark priority />
        </Link>
        <nav aria-label="Main" className="hidden min-w-0 flex-wrap items-center justify-end gap-x-7 nav:flex">
          <NavLinks className="flex min-w-0 flex-wrap gap-x-7" linkClassName="flex min-h-11 items-center border-b-2 border-transparent hover:border-outline aria-[current=page]:border-gold" />
          <ButtonLink href="/consultation">Book a Consultation</ButtonLink>
        </nav>
        <MobileMenu identity={<IdentityMark />} />
      </div>
    </header>
  );
}
