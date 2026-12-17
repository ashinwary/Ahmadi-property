/** A link to another website. Opens in the same tab, like every other link. */
export function OutsideLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} rel="noreferrer" className="text-link">{children}</a>;
}
