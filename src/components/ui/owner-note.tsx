import type { ReactNode } from "react";
import { showOwnerNotes } from "@/config/stage";

/** Tells the owner what is missing. Shown only on the owner's own computer, never to visitors or clients. */
export function OwnerNote({ children }: { children: ReactNode }) {
  if (!showOwnerNotes) return null;
  return (
    <p className="max-w-[60ch] border border-dashed border-outline bg-white px-4 py-3 text-small text-charcoal">
      <strong>Owner note:</strong> {children}
    </p>
  );
}
