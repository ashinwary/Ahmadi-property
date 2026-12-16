"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; count?: number };

/** Dashboard sections. The current one is marked for screen readers and with a gold rule. */
export function AdminNavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <ul className="flex flex-col">
      {items.map(({ href, label, count }) => {
        const current = href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link href={href} aria-current={current ? "page" : undefined}
              className={`flex min-h-11 items-center justify-between gap-3 border-l-[3px] py-2 pr-3 pl-4 ${current ? "border-gold font-semibold text-ivory" : "border-transparent text-mist hover:text-ivory"}`}>
              <span>{label}</span>
              {count ? <span className="min-w-7 bg-gold px-1.5 text-center text-small font-semibold text-navy">{count}<span className="sr-only"> waiting</span></span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
