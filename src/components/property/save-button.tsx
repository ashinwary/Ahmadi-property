"use client";

import { toggleSaved, useSaved } from "@/features/saved/store";

export function SaveButton({ slug, title, className = "" }: { slug: string; title: string; className?: string }) {
  const saved = useSaved()?.includes(slug) ?? false;
  return (
    <button type="button" aria-pressed={saved} aria-label={`Save ${title}`} onClick={() => toggleSaved(slug)}
      className={`flex min-h-11 items-center gap-2 rounded-control border border-navy bg-ivory px-3 text-small font-medium text-navy hover:bg-white ${className}`}>
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path d="M3.5 1.5h9v13L8 11l-4.5 3.5Z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      </svg>
      {saved ? "Saved" : "Save"}
    </button>
  );
}
