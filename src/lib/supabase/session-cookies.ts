import type { CookieOptions } from "@supabase/ssr";

/**
 * Admin login cookies: unreadable by page scripts, sent only to dashboard addresses, and secure on the live site.
 * All login work happens on the server, so the browser never needs to read them.
 */
export const adminCookieOptions: CookieOptions = {
  path: "/admin",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.VERCEL === "1",
};
