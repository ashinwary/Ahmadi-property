import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Search engine basics, browser protections, the policy pages and the consultation page, on the public site
// without a database (as before launch).

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const pages = [
  "/", "/buy", "/sell", "/properties", "/communities", "/communities/ajax", "/about", "/contact", "/consultation",
  "/privacy", "/terms", "/accessibility", "/properties/demo-1",
];

test("every page: strict script rule with a fresh code, standard headers, and no blocked scripts", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => { if (/Content.Security.Policy|Refused to/i.test(message.text())) blocked.push(message.text()); });
  const codes = new Set<string>();
  for (const path of pages) {
    const response = (await page.goto(path))!;
    const headers = response.headers();
    const policy = headers["content-security-policy"] ?? "";
    const code = /'nonce-([^']+)'/.exec(policy)?.[1];
    expect(code, path).toBeTruthy();
    codes.add(code!);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-robots-tag"]).toBe("noindex, nofollow"); // not production
    // Next.js put the code on its scripts. (Browsers hide it from the page itself, so the raw page is checked.)
    const html = await response.text();
    expect(html.match(/<script\b(?![^>]*\b(nonce=|type="application\/ld\+json"))[^>]*>/g), path).toBeNull(); // no runnable script without the code (structured data is never run)
    expect(new Set([...html.matchAll(/\bnonce="([^"]*)"/g)].map((match) => match[1])), path).toEqual(new Set([code])); // and only this view's code
  }
  expect(codes.size).toBe(pages.length); // a new code for every page view
  // Interactive parts still work under the rule: the saved-homes button and the search form.
  await page.goto("/properties");
  const save = page.getByRole("button", { name: /^Save / }).first();
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  expect(blocked).toEqual([]);
});

test("each page has its own title, description, one main heading and its canonical address", async ({ page }) => {
  const titles = new Set<string>();
  for (const path of pages.filter((one) => one !== "/properties/demo-1")) {
    await page.goto(path);
    const title = await page.title();
    expect(titles.has(title), `${path}: ${title}`).toBe(false);
    titles.add(title);
    expect(await page.locator("meta[name=description]").getAttribute("content"), path).toBeTruthy();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.locator("link[rel=canonical]").getAttribute("href"), path).toBe(`http://localhost:3101${path === "/" ? "" : path}`);
    expect(await page.locator("meta[name=robots]").getAttribute("content"), path).toBe("noindex, nofollow"); // not production
  }
});

test("filtered searches point to the plain list; private pages are never indexed", async ({ page }) => {
  await page.goto("/properties?location=ajax&beds=3&sort=price_low");
  expect(await page.locator("link[rel=canonical]").getAttribute("href")).toBe("http://localhost:3101/properties?location=ajax");
  for (const path of ["/saved", "/design-system", "/newsletter/confirm?code=x", "/newsletter/unsubscribe?code=x"]) {
    await page.goto(path);
    expect(await page.locator("meta[name=robots]").getAttribute("content"), path).toMatch(/noindex/);
  }
});

test("before launch, robots.txt keeps search engines out and the sitemap is empty", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toMatch(/User-Agent: \*\s+Disallow: \/\s*$/);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<urlset");
  expect(sitemap).not.toContain("<url>");
});

test("structured data: none for demonstration homes; valid breadcrumbs on community pages", async ({ page }) => {
  await page.goto("/properties/demo-1");
  await expect(page.locator("script[type='application/ld+json']")).toHaveCount(0);
  await page.goto("/");
  const business = JSON.parse((await page.locator("script[type='application/ld+json']").textContent())!);
  expect(business).toMatchObject({ "@type": "RealEstateAgent", parentOrganization: { name: "Right At Home Realty Inc." } });
  await page.goto("/communities/ajax");
  const data = JSON.parse((await page.locator("script[type='application/ld+json']").textContent())!);
  expect(data).toMatchObject({ "@type": "BreadcrumbList", itemListElement: [
    { name: "Communities" }, { name: "Durham Region", item: "http://localhost:3101/communities/durham-region" },
    { name: "Ajax", item: "http://localhost:3101/communities/ajax" },
  ] });
  await page.goto("/communities/bowmanville");
  const nested = JSON.parse((await page.locator("script[type='application/ld+json']").textContent())!);
  expect(nested.itemListElement.map((item: { name: string }) => item.name)).toEqual(["Communities", "Durham Region", "Clarington", "Bowmanville"]);
});

for (const [path, heading] of [["/privacy", "Privacy policy"], ["/terms", "Terms of use"], ["/accessibility", "Accessibility"]] as const) {
  test(`${path} is written, marked as a draft for review, linked from every page and accessible`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: heading.split(" ")[0]! }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByRole("status").filter({ hasText: "Draft for review" })).toBeVisible();
    await expect(page.getByText("not built yet")).toHaveCount(0);
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => v.id)).toEqual([]);
  });
}

test("the privacy policy names every company that processes information, and the chat's storage period", async ({ page }) => {
  await page.goto("/privacy");
  for (const name of ["Supabase", "Vercel", "Anthropic", "Resend"]) await expect(page.getByRole("rowheader", { name })).toBeVisible();
  await expect(page.getByRole("row", { name: /did not lead to a request.*30 days/ })).toBeVisible();
  await expect(page.getByText("no advertising or analytics cookies")).toBeVisible();
});

test("the consultation page: a request, not a booking; selling opens as a valuation consultation", async ({ page }) => {
  await page.goto("/sell");
  await page.getByRole("link", { name: "Request a valuation consultation" }).first().click();
  await expect(page).toHaveURL("/consultation?about=selling");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Request a valuation consultation");
  const form = page.getByRole("form", { name: "Request a consultation" });
  await expect(form.getByLabel("What is it about?")).toHaveValue("selling");
  await expect(form.getByRole("checkbox")).not.toBeChecked();
  await form.getByRole("button", { name: "Request a consultation" }).click();
  await expect(form.getByText("Say which days and times suit you")).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => v.id)).toEqual([]);
  await form.getByLabel("Full name").fill("Casey Example");
  await form.getByLabel("Email", { exact: true }).fill("casey@example.com");
  await form.getByLabel("Days and times that suit you").fill("Saturday morning");
  await form.getByRole("button", { name: "Request a consultation" }).click();
  await expect(form.getByRole("status")).toContainText("Nothing was sent or saved."); // no database before launch
  await page.goto("/consultation?about=__proto__");
  await expect(page.getByLabel("What is it about?")).toHaveValue("unsure");
});

test("removed placeholder pages: unknown addresses are not found", async ({ request }) => {
  expect((await request.get("/consultation")).status()).toBe(200);
  expect((await request.get("/not-a-page")).status()).toBe(404);
});
