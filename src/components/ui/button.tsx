import Link from "next/link";
import type { ComponentProps } from "react";

export type Look = "main" | "outline" | "main-on-navy" | "outline-on-navy";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control border px-6 py-3 text-center font-medium leading-tight transition-colors duration-150 disabled:cursor-not-allowed disabled:border-outline disabled:bg-transparent disabled:text-slate";

const looks: Record<Look, string> = {
  main: "border-navy bg-navy text-ivory hover:bg-navy-raised",
  outline: "border-navy text-navy hover:bg-navy hover:text-ivory",
  "main-on-navy": "border-ivory bg-ivory text-navy hover:bg-grey",
  "outline-on-navy": "border-ivory text-ivory hover:bg-ivory hover:text-navy",
};

/** The button look, for the rare link that cannot be a Next.js Link (one that leaves the site). */
export const buttonClasses = (look: Look = "main", className = "") => `${base} ${looks[look]} ${className}`;

export function Button({ look = "main", className = "", type = "button", ...props }: ComponentProps<"button"> & { look?: Look }) {
  return <button type={type} className={`${base} ${looks[look]} ${className}`} {...props} />;
}

export function ButtonLink({ look = "main", className = "", ...props }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link className={`${base} ${looks[look]} ${className}`} {...props} />;
}
