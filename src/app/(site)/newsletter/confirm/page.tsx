import type { Metadata } from "next";
import { LinkAction } from "@/components/newsletter/link-action";

export const metadata: Metadata = { title: "Confirm your newsletter subscription", robots: { index: false, follow: false }, referrer: "no-referrer" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function Page({ searchParams }: PageProps<"/newsletter/confirm">) {
  const code = one((await searchParams).code).slice(0, 64);
  return (
    <section className="shell max-w-2xl py-20 lg:py-28">
      <h1 className="text-h1">Confirm your newsletter subscription</h1>
      <p className="mt-6 mb-10 text-lead">Press the button to start receiving the newsletter at the address this link was sent to.</p>
      <LinkAction kind="confirm" code={code} />
    </section>
  );
}
