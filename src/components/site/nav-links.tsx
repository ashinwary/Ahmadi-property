"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { mainNavigation } from "@/config/navigation";

type Props = { className?: string; linkClassName?: string; onNavigate?: () => void };

export function NavLinks({ className, linkClassName, onNavigate }: Props) {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <ul className={className}>
      {mainNavigation.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} className={linkClassName} aria-current={isCurrent(href) ? "page" : undefined} onClick={onNavigate}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
