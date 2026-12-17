"use client";

import Link from "next/link";
import { useSaved } from "@/features/saved/store";

export function SavedLink({ className = "" }: { className?: string }) {
  const count = useSaved()?.length ?? 0;
  return <Link href="/saved" className={className}>Saved homes{count > 0 && ` (${count})`}</Link>;
}
