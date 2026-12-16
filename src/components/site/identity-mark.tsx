import Image from "next/image";
import { identity } from "@/config/identity";
import logo from "@/assets/brand/logo.png";
import logoOnNavy from "@/assets/brand/logo-on-navy.png";

/**
 * Brand and brokerage always appear together (RECO). The logo is the owner's (supplied 2026-12-10); the brokerage
 * name stays in plain text under it, so it is always readable and never part of a picture.
 */
export function IdentityMark({ tone = "light", priority = false }: { tone?: "light" | "navy"; priority?: boolean }) {
  return (
    <div className="leading-tight">
      <Image
        src={tone === "navy" ? logoOnNavy : logo}
        alt={identity.brandFull}
        priority={priority}
        sizes="(min-width: 64rem) 135px, 120px"
        className="h-16 w-auto lg:h-[4.5rem]"
      />
      <p className={`mt-1 text-small font-medium ${tone === "navy" ? "text-ivory" : "text-charcoal"}`}>{identity.brokerageName}</p>
    </div>
  );
}
