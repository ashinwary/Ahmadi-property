import type { ReactNode } from "react";
import { IdentityMark } from "@/components/site/identity-mark";
import { signOut } from "@/features/admin/auth-actions";
import type { Admin } from "@/features/admin/store";
import { AdminNavLinks, type NavItem } from "./nav";

function Account({ admin }: { admin: Admin }) {
  return (
    <div className="flex flex-col gap-3 border-t border-navy-raised px-4 pt-5 text-small">
      <p className="text-mist"><span className="block font-semibold text-ivory">{admin.displayName}</span>{admin.role === "owner" ? "Owner" : "Staff"}</p>
      <form action={signOut}>
        <button type="submit" className="min-h-11 text-gold underline underline-offset-4 hover:decoration-2">Sign out</button>
      </form>
    </div>
  );
}

/** The dashboard frame: a navy column of sections on wide screens, a menu button on phones. */
export function AdminShell({ admin, items, children }: { admin: Admin; items: NavItem[]; children: ReactNode }) {
  return (
    <div className="min-h-svh bg-ivory lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a href="#content" className="sr-only z-50 bg-ivory p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <header className="on-navy bg-navy text-ivory lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:py-7">
        <div className="flex items-center justify-between gap-4 px-5 py-4 lg:block lg:px-5 lg:py-0">
          <IdentityMark tone="navy" />
          <details className="group lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center border border-ivory px-4 font-medium">
              <span className="group-open:hidden">Menu</span><span className="hidden group-open:inline">Close</span>
            </summary>
            <nav aria-label="Dashboard" className="absolute inset-x-0 z-40 mt-4 border-t border-navy-raised bg-navy pb-6 shadow-float">
              <AdminNavLinks items={items} />
              <div className="mt-4"><Account admin={admin} /></div>
            </nav>
          </details>
        </div>
        <nav aria-label="Dashboard" className="mt-10 hidden flex-1 lg:block"><AdminNavLinks items={items} /></nav>
        <div className="hidden lg:block"><Account admin={admin} /></div>
      </header>
      <main id="content" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto max-w-[76rem]">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-grey pb-6">
      <div className="max-w-[60ch]">
        <h1 className="text-h2">{title}</h1>
        {intro && <div className="mt-2 text-slate">{intro}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}

/** A table that scrolls sideways on small screens instead of squeezing its columns. */
export function TableFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto border border-grey bg-white">
      <table className="admin-table w-full min-w-[44rem] border-collapse text-left">{children}</table>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-outline bg-white px-6 py-10">
      <p className="font-serif text-h3 text-navy">{title}</p>
      {children && <div className="mt-2 max-w-[60ch] text-slate">{children}</div>}
    </div>
  );
}
