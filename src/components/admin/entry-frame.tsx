import type { ReactNode } from "react";
import { IdentityMark } from "@/components/site/identity-mark";

/** The quiet frame around sign-in steps: the brand, one heading, one task. */
export function EntryFrame({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main className="min-h-svh bg-ivory">
      <div className="mx-auto flex min-h-svh w-full max-w-[30rem] flex-col justify-center px-5 py-14">
        <IdentityMark />
        <h1 className="mt-10 text-h2">{title}</h1>
        {intro && <div className="mt-3 text-charcoal">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}
