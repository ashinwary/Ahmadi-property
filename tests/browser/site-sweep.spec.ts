import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { gzipSync } from "node:zlib";

// Phase 14: every public page at every planned width (TESTING_PLAN.md §2), with the checks that apply to all
// of them, and page-weight budgets that keep the Phase 14 performance fixes from quietly coming undone.

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const scan = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const widths = [320, 390, 768, 1024, 1440, 1920];
const pages = [
  "/", "/properties", "/properties?view=list", "/properties?view=map", "/properties/demo-1", "/communities", "/communities/ajax",
  "/communities/toronto", "/communities/durham-region", "/communities/niagara-region", "/communities/oxford-county", "/buy", "/sell", "/about", "/contact", "/consultation", "/consultation?about=selling", "/saved",
  "/privacy", "/terms", "/accessibility", "/newsletter/confirm", "/newsletter/unsubscribe",
];
// Pages first built in Phases 12 and 13, which no other browser test scans for accessibility.
const unscanned = ["/consultation", "/saved", "/privacy", "/terms", "/accessibility", "/newsletter/confirm", "/newsletter/unsubscribe", "/a-page-that-does-not-exist"];

test("every public page fits every planned width, from a 320-pixel phone to a 1920-pixel screen", async ({ page }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of pages) {
      const response = await page.goto(path);
      if (response?.status() !== 200) problems.push(`${path} answered ${response?.status()}`);
      const extra = await overflow(page);
      if (extra > 0) problems.push(`${path} at ${width}px scrolls sideways by ${extra}px`);
    }
  }
  expect(problems).toEqual([]);
});

for (const path of unscanned) {
  test(`${path}: no automated accessibility problems on a phone or a desktop`, async ({ page }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      expect(await scan(page), `${width}px`).toEqual([]);
    }
  });
}

test("every public page has one main heading, and the first key press offers the skip link", async ({ page, browserName }) => {
  test.setTimeout(120_000);
  // Safari on a Mac moves between links with Option+Tab unless "Press Tab to highlight each item" is switched on.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
    await page.keyboard.press(tab);
    await expect(page.locator(":focus"), path).toHaveText("Skip to content");
  }
  // The "not found" page has no menu to skip: one heading, then its two links.
  await page.goto("/a-page-that-does-not-exist");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.keyboard.press(tab);
  await expect(page.locator(":focus")).toHaveText("Go to the homepage");
});

test.describe("page weight", () => {
  // Compressed sizes, the way they travel. Measured in Phase 14: 85 kB for the home page, which carries the
  // region map. The map's outlines were sent twice until then, which made the page 140 kB.
  const budgets: Record<string, number> = { "/": 100, "/communities": 90, "/communities/niagara-region": 90, "/communities/ajax": 90, "/properties/demo-1": 90, "/properties": 40, "/about": 30 };

  for (const [path, kB] of Object.entries(budgets)) {
    test(`${path} is under ${kB} kB of compressed HTML`, async ({ request }) => {
      const html = await (await request.get(path)).body();
      expect(Math.round(gzipSync(html).length / 1024)).toBeLessThanOrEqual(kB);
    });
  }

  test("the map's land outline is written once in the page", async ({ request }) => {
    const html = await (await request.get("/")).text();
    const outline = html.match(/<path id="land-durham-region" d="([^"]{40})/)?.[1];
    expect(outline).toBeTruthy();
    expect(html.split(`d="${outline}`).length - 1).toBe(1);
  });

  test("the home page photograph is fetched first, not after the scripts", async ({ request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toMatch(/<link rel="preload" as="image"[^>]*fetchPriority="high"/);
  });

  test("the browser downloads less than 200 kB of compressed script on any page", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Transfer sizes are read from Chrome's network log");
    for (const path of ["/", "/properties", "/properties/demo-1", "/communities/ajax", "/contact"]) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      const types = new Map<string, string>();
      let bytes = 0;
      cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
      cdp.on("Network.loadingFinished", (e) => { if (types.get(e.requestId) === "Script") bytes += e.encodedDataLength; });
      await page.goto(path, { waitUntil: "networkidle" });
      expect(Math.round(bytes / 1024), path).toBeLessThan(200);
      await cdp.detach();
    }
  });
});
