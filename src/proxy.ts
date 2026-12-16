import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/config/site";
import { publicDatabaseEnv } from "@/lib/env";
import { contentSecurityPolicy } from "@/lib/security-headers";
import { adminCookieOptions } from "@/lib/supabase/session-cookies";
import { readLimit, timedFetch } from "@/lib/supabase/timed-fetch";

/**
 * Runs before every page:
 * - gives each page view a fresh one-time code (nonce) that the browser requires on every script, so a script
 *   injected into the page cannot run;
 * - for the dashboard, keeps admin logins fresh and stops caching and indexing. That is not the security check:
 *   every admin page and action checks the login and role itself, and the database checks them again.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development", siteUrl.startsWith("https://"));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const admin = request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/");

  const next = () => {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", policy);
    if (admin) {
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
  };

  let response = next();
  const env = admin ? publicDatabaseEnv() : null;
  if (!env) return response;
  const client = createServerClient(env.url, env.key, {
    cookieOptions: adminCookieOptions,
    global: { fetch: timedFetch(readLimit) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) {
          request.cookies.set(name, value);
          requestHeaders.set("cookie", request.cookies.toString());
        }
        response = next();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await client.auth.getClaims().catch(() => null);
  return response;
}

// Pages only: not the server's own files, images or link prefetches.
export const config = {
  matcher: [{
    source: "/((?!api/|_next/static|_next/image|listing-photos/|icon.svg|favicon.ico|robots.txt|sitemap.xml).*)",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
