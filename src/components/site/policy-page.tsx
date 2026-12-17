import type { ReactNode } from "react";
import { Notice } from "@/components/ui/notice";
import { policyReview, policyVersion } from "@/config/policies";

/** The shared frame for the privacy policy, terms and accessibility statement. */
export function PolicyPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <article className="shell max-w-3xl py-20 lg:py-28">
      <h1 className="text-display">{title}</h1>
      <p className="mt-7 text-lead">{intro}</p>
      <p className="mt-4 text-small text-slate">Version: {policyVersion}</p>
      {!policyReview.reviewed && (
        <div className="mt-8">
          <Notice kind="info" title="Draft for review">
            This text describes how the website works today. The brokerage, and a lawyer where needed, will review it before the site launches.
          </Notice>
        </div>
      )}
      <div className="policy mt-12 flex flex-col gap-10">{children}</div>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-h2">{title}</h2>
      {children}
    </section>
  );
}
