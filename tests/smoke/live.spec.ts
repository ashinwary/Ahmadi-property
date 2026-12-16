import { expect, test } from "@playwright/test";

// Read-only checks of a deployed site, run after each deployment (DEPLOYMENT.md, steps 8 and 10).
// They only load pages: no form is submitted, no lead, chat or email is created.

const production = process.env.SMOKE_EXPECT === "production";
const pages = ["/", "/properties", "/communities", "/communities/oshawa", "/buy", "/sell", "/about", "/contact", "/consultation", "/privacy", "/terms", "/accessibility"];

test("every main page opens, with the security headers", async ({ request }) => {
  for (const path of pages) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["content-security-policy"], path).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'[^;]*'strict-dynamic'/);
    expect(headers["strict-transport-security"], path).toMatch(/max-age=\d{7,}/);
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
  }
});

test("no placeholder, demonstration home or owner note is visible", async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const text = await page.locator("body").innerText();
    expect(text.match(/\[[A-Z][^\]]{2,60}\]/g) ?? [], path).toEqual([]); // e.g. [Agent name, as registered]
    expect(text, path).not.toMatch(/Demonstration property|Demonstration:|Owner note:|Draft for review/);
  }
});

test("the page loads nothing from other websites", async ({ page, baseURL }) => {
  const others = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["data:", "blob:"].includes(url.protocol) && url.origin !== new URL(baseURL!).origin) others.add(url.origin);
  });
  for (const path of ["/", "/properties", "/contact"]) await page.goto(path, { waitUntil: "networkidle" });
  expect([...others]).toEqual([]);
});

test("search engines: indexed only on the production domain", async ({ request, baseURL }) => {
  const home = await request.get("/");
  const robots = await (await request.get("/robots.txt")).text();
  if (production) {
    expect(home.headers()["x-robots-tag"] ?? "").not.toMatch(/noindex/);
    expect(await home.text()).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    expect(robots).toContain(`Sitemap: ${baseURL!.replace(/\/$/, "")}/sitemap.xml`);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const hosts = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc!).origin));
    expect([...hosts]).toEqual([new URL(baseURL!).origin]);
    expect(sitemap).not.toMatch(/demo-/);
  } else {
    expect(home.headers()["x-robots-tag"]).toMatch(/noindex/);
    expect(robots).toMatch(/Disallow: \//);
  }
});

test("the dashboard needs a login and is never cached or indexed", async ({ request }) => {
  const response = await request.get("/admin", { maxRedirects: 0 });
  expect([302, 303, 307, 308]).toContain(response.status());
  expect(response.headers()["location"]).toMatch(/\/admin\/sign-in/);
  const signIn = await request.get("/admin/sign-in");
  expect(signIn.headers()["cache-control"]).toMatch(/no-store/);
  expect(signIn.headers()["x-robots-tag"]).toMatch(/noindex/);
});

test("the scheduled jobs refuse anyone without the secret", async ({ request }) => {
  for (const path of ["/api/cron/notifications", "/api/cron/retention"]) {
    expect((await request.get(path)).status(), path).toBe(403);
    expect((await request.get(path, { headers: { authorization: "Bearer guess" } })).status(), path).toBe(403);
  }
});

test("Ahmadi AI is offered only when it is connected", async ({ request }) => {
  const status = await (await request.get("/api/advisor")).json();
  if (production) expect(status.available, "Ahmadi AI is off: check ANTHROPIC_API_KEY, AI_DAILY_BUDGET_USD, HASH_SECRET and the database settings").toBe(true);
  expect(Object.keys(status)).not.toContain("reason"); // the reason it is off is for logs, never for visitors
});
