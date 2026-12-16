"use client";

import { useSyncExternalStore } from "react";

// Saved homes stay in this browser. Phase 9 decides whether they also move to the database.
const KEY = "saved-homes";
const MOST = 50;
const none: string[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; list: string[] } = { raw: null, list: none };

function read(): string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { return cache.list; } // storage can be blocked
  if (raw !== cache.raw) {
    let list: unknown = [];
    try { list = JSON.parse(raw ?? "[]"); } catch { /* damaged: start again */ }
    cache = { raw, list: Array.isArray(list) ? list.filter((slug): slug is string => typeof slug === "string").slice(0, MOST) : none };
  }
  return cache.list;
}

function write(list: string[]) {
  const raw = JSON.stringify(list.slice(0, MOST));
  try { localStorage.setItem(KEY, raw); } catch { /* kept for this visit only */ }
  cache = { raw, list: list.slice(0, MOST) };
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  window.addEventListener("storage", tell); // another tab
  return () => { listeners.delete(tell); window.removeEventListener("storage", tell); };
}

/** Null while the page is still starting, so nothing flashes the wrong answer. */
export const useSaved = (): string[] | null => useSyncExternalStore(subscribe, read, () => null);
export const toggleSaved = (slug: string) => write(read().includes(slug) ? read().filter((other) => other !== slug) : [slug, ...read()]);
export const keepOnly = (slugs: string[]) => write(read().filter((slug) => slugs.includes(slug)));
