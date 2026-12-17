import { afterEach, describe, expect, test, vi } from "vitest";
import { checkLaunchReadiness, launchProblems } from "@/config/launch-check";
import { asScript, breadcrumbs, business, listing } from "@/features/seo/structured-data";
import { fromScheduler } from "@/lib/cron";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";
import type { PropertyDetails } from "@/features/properties/types";

describe("browser protections", () => {
  test("scripts need this page view's code; nothing loads from other websites; no framing", () => {
    const policy = contentSecurityPolicy("abc123");
    expect(policy).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain("unsafe-eval");
    for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "connect-src 'self'"]) expect(policy).toContain(rule);
    expect(policy).not.toMatch(/https?:\/\//);
    expect(policy).not.toContain("upgrade-insecure-requests");
    expect(contentSecurityPolicy("x", false, true)).toContain("upgrade-insecure-requests");
    expect(contentSecurityPolicy("x", true)).toContain("'unsafe-eval'"); // development only
  });

  test("every response carries the standard headers; only production may be indexed", () => {
    const names = (indexable: boolean) => securityHeaders(indexable).map((header) => header.key);
    expect(names(true)).toEqual(expect.arrayContaining(["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]));
    expect(names(true)).not.toContain("X-Robots-Tag");
    expect(securityHeaders(false).find((header) => header.key === "X-Robots-Tag")?.value).toBe("noindex, nofollow");
  });

  test("scheduled jobs need the full secret", () => {
    const env = { CRON_SECRET: "s".repeat(40) };
    const asked = (authorization?: string) => new Request("https://example.test/api/cron/retention", { headers: authorization ? { authorization } : {} });
    expect(fromScheduler(asked(`Bearer ${"s".repeat(40)}`), env)).toBe(true);
    expect(fromScheduler(asked(`Bearer ${"s".repeat(39)}`), env)).toBe(false);
    expect(fromScheduler(asked(), env)).toBe(false);
    expect(fromScheduler(asked("Bearer short"), { CRON_SECRET: "short" })).toBe(false); // a weak secret is never accepted
  });
});

describe("the launch check", () => {
  test("lists what is missing: the https address, and no longer the policies or photographs", () => {
    const problems = launchProblems({});
    expect(problems.filter((problem) => problem.endsWith("is still a placeholder"))).toEqual([]); // all supplied on 2026-12-09
    expect(problems.filter((problem) => problem.startsWith("identity.address"))).toEqual([]); // full address supplied
    expect(problems.some((problem) => problem.includes("not been recorded as reviewed"))).toBe(false); // owner's review, 2026-12-16
    expect(problems.some((problem) => problem.startsWith("the agent's portrait"))).toBe(false); // accepted by the owner on 2026-12-17
    expect(problems.some((problem) => problem.startsWith("the home page photograph"))).toBe(false); // the drawing is permanent
    expect(problems).toContain("SITE_URL must be the site's https address");
  });
  test("stops only a production deployment build", () => {
    expect(() => checkLaunchReadiness({ VERCEL_ENV: "production" })).toThrow(/Not ready to launch/);
    expect(() => checkLaunchReadiness({ VERCEL_ENV: "preview" })).not.toThrow();
    expect(() => checkLaunchReadiness({})).not.toThrow();
  });
});

const home = (more: Partial<PropertyDetails> = {}): PropertyDetails => ({
  slug: "real-1", title: "Bungalow on a quiet street", type: "detached", price: 899000, place: "Whitby", community: "whitby",
  bedrooms: 3, bathrooms: 2, squareFeet: 1500, status: "active", listingBrokerage: "Brokerage", drawing: "bungalow" as PropertyDetails["drawing"],
  isDemo: false, description: "", features: [], lotSize: null, parkingSpaces: null, listingReference: null, address: null, listedAt: "2026-12-01T10:00:00Z",
  ...more,
});

describe("structured data", () => {
  test("describes a real home for sale with its price, and nothing for demonstration or sold homes", () => {
    expect(listing(home())).toMatchObject({ "@type": "RealEstateListing", datePosted: "2026-12-01", offers: { price: 899000, priceCurrency: "CAD" } });
    expect(listing(home({ price: null }))).not.toHaveProperty("offers");
    expect(listing(home({ isDemo: true }))).toBeNull();
    expect(listing(home({ status: "sold" }))).toBeNull();
    expect(JSON.stringify(listing(home()))).not.toMatch(/rating|review/i);
  });
  test("the business is described with the owner's details and every area served, and no rating", () => {
    expect(business()).toMatchObject({
      "@type": "RealEstateAgent", telephone: "416-471-0680", parentOrganization: { name: "Right At Home Realty Inc." },
    });
    expect(business()!.areaServed).toHaveLength(8);
    expect(JSON.stringify(business())).not.toMatch(/rating|review/i);
  });
  test("breadcrumbs are numbered in order, and text cannot close the script element", () => {
    expect(breadcrumbs([["Communities", "/communities"], ["Ajax", "/communities/ajax"]])).toMatchObject({ itemListElement: [{ position: 1, name: "Communities" }, { position: 2, name: "Ajax" }] });
    expect(asScript({ name: "</script><script>alert(1)</script>" })).not.toContain("</script>");
    expect(JSON.parse(asScript({ name: "</script>" }))).toEqual({ name: "</script>" });
  });
});

describe("robots and sitemap", () => {
  afterEach(() => { vi.resetModules(); vi.doUnmock("@/config/site"); });

  test("outside production, search engines are told to stay away and the sitemap is empty", async () => {
    vi.doMock("@/config/site", () => ({ indexable: false, siteUrl: "http://localhost:3000" }));
    vi.doMock("next/server", () => ({ connection: async () => undefined }));
    expect((await import("@/app/robots")).default()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(await (await import("@/app/sitemap")).default()).toEqual([]);
  });

  test("in production, private pages are excluded and the sitemap lists public pages but no demonstration homes", async () => {
    vi.doMock("@/config/site", () => ({ indexable: true, siteUrl: "https://example.test" }));
    vi.doMock("next/server", () => ({ connection: async () => undefined }));
    const robots = (await import("@/app/robots")).default();
    expect(robots.sitemap).toBe("https://example.test/sitemap.xml");
    expect(JSON.stringify(robots.rules)).toContain("/admin");
    const urls = (await (await import("@/app/sitemap")).default()).map((entry) => entry.url);
    expect(urls).toContain("https://example.test");
    expect(urls).toContain("https://example.test/communities/ajax");
    expect(urls).toContain("https://example.test/privacy");
    expect(urls.some((url) => url.includes("/properties/demo-"))).toBe(false); // the demonstration homes in tests
    expect(urls.some((url) => /admin|saved|newsletter|design-system/.test(url))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("where the website runs", () => {
  test("the server code runs in Montréal, as the privacy policy says", async () => {
    const { readFileSync } = await import("node:fs");
    const settings = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
    expect(settings.regions).toEqual(["yul1"]); // Vercel's Montréal region; the default would be Washington, D.C.
    const policy = readFileSync(new URL("../../src/app/(site)/privacy/page.tsx", import.meta.url), "utf8");
    expect(policy).toContain('"Canada for the website\'s server code; its network is worldwide"');
  });
});
