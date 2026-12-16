"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { NavLinks } from "./nav-links";
import { ButtonLink } from "@/components/ui/button";

const iconButton = "inline-flex min-h-11 shrink-0 items-center gap-2 border border-navy px-4 font-medium text-navy rounded-control";

/** A native dialog: the browser keeps focus inside, closes on Escape and returns focus. */
export function MobileMenu({ identity }: { identity: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    // The full menu replaces this one on wide screens.
    const wide = window.matchMedia("(min-width: 73rem)");
    const closeWhenWide = () => wide.matches && dialog.current?.close();
    wide.addEventListener("change", closeWhenWide);
    return () => wide.removeEventListener("change", closeWhenWide);
  }, []);

  return (
    <div className="nav:hidden">
      <button type="button" className={iconButton} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        Menu
      </button>
      <dialog ref={dialog} aria-label="Menu" className="menu-sheet">
        <div className="flex min-h-full flex-col">
          <div className="shell flex items-center justify-between gap-6 border-b border-grey py-3">
            {identity}
            <button type="button" className={iconButton} onClick={close}>Close</button>
          </div>
          <nav aria-label="Main" className="shell flex grow flex-col justify-between gap-8 py-6">
            <NavLinks onNavigate={close} linkClassName="flex min-h-13 items-center border-b border-grey py-1 font-serif text-h2 text-navy aria-[current=page]:text-bronze" />
            <ButtonLink href="/consultation" onClick={close}>Book a Consultation</ButtonLink>
          </nav>
        </div>
      </dialog>
    </div>
  );
}
