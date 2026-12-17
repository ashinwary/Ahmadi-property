import { IdentityMark } from "@/components/site/identity-mark";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="shell flex min-h-svh flex-col justify-center py-16">
      <IdentityMark />
      <h1 className="mt-14 text-h1">We could not find that page</h1>
      <p className="mt-4 max-w-[52ch] text-lead">The address may have changed, or the property may no longer be listed.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <ButtonLink href="/">Go to the homepage</ButtonLink>
        <ButtonLink href="/properties" look="outline">Explore Properties</ButtonLink>
      </div>
    </main>
  );
}
