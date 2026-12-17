import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import facts from "../../src/data/community-facts.json";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const scan = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const slugs = Object.keys(facts.places);
const main = ["/buy", "/sell", "/about", "/contact", "/communities"];

for (const path of [...main, "/communities/oshawa", "/communities/north-york", "/communities/richmond-hill"]) {
  test(`${path}: accessible and fits at phone, tablet and desktop widths, and at 200% text`, async ({ page }) => {
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      expect(await overflow(page), `${width}px`).toBeLessThanOrEqual(0);
      expect(await scan(page), `${width}px`).toEqual([]);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(await overflow(page), "200% text").toBeLessThanOrEqual(0);
  });
}

test("all 19 communities: complete, distinct, sourced, and honest about smaller places", async ({ page }) => {
  expect(slugs).toHaveLength(19);
  const seen = { titles: new Set<string>(), descriptions: new Set<string>(), intros: new Set<string>() };
  for (const slug of slugs) {
    await page.goto(`/communities/${slug}`);
    const name = await page.getByRole("heading", { level: 1 }).innerText();
    seen.titles.add(await page.title());
    seen.descriptions.add((await page.locator('meta[name="description"]').getAttribute("content")) ?? "");
    seen.intros.add(await page.locator("h1 + p").innerText());
    const headings = (await page.locator("main h2").allTextContents()).join("|");
    for (const part of ["Search homes in", "Getting to know", "The homes here", "Getting around", "Local services", "Nearby communities"]) expect(headings, slug).toContain(part);
    await expect(page.getByRole("search").getByLabel("Location"), slug).toHaveValue(slug);
    await expect(page.getByRole("link", { name: `See homes in ${name}` })).toHaveAttribute("href", `/properties?location=${slug}`);
    expect(await page.locator("main h3").count(), slug).toBeGreaterThanOrEqual(2);
    expect(await page.getByText(/^Source: /).count(), slug).toBe(await page.locator("main h3").count());
    // Census numbers belong only on the place they were counted for.
    const whole = facts.places[slug as keyof typeof facts.places].censusArea === slug;
    await expect(page.getByText("The 2021 Census counted"), slug).toHaveCount(whole ? 1 : 0);
    expect(await page.locator("main").innerText(), slug).not.toMatch(/undefined|NaN|\[object|school rating|safe neighbou?rhood|best place|family[- ]friendly/i);
  }
  for (const set of Object.values(seen)) expect(set.size).toBe(19);
});

test("the figures on a community page match the official data file", async ({ page }) => {
  const { homes, population, homeTypes } = facts.places.oshawa;
  await page.goto("/communities/oshawa");
  const section = page.locator("section", { has: page.getByRole("heading", { name: "The homes here" }) });
  await expect(section).toContainText(homes.toLocaleString("en-CA"));
  await expect(section).toContainText(population.toLocaleString("en-CA"));
  await expect(section.locator("dl > div", { hasText: "Detached houses" }).first()).toContainText(`${Math.round((homeTypes.detached / homes) * 100)}%`);
});

test("every link inside the new pages opens, and the index lists every community", async ({ page, request }) => {
  const internal = new Set<string>();
  for (const path of [...main, ...slugs.map((slug) => `/communities/${slug}`)]) {
    await page.goto(path);
    for (const href of await page.locator("main a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) internal.add(href);
  }
  for (const slug of slugs) expect([...internal]).toContain(`/communities/${slug}`);
  for (const href of internal) expect((await request.get(href)).status(), href).toBe(200);
});

test("contact form: phone is optional, and without a database it says plainly that nothing was sent", async ({ page }) => {
  await page.goto("/contact");
  const form = page.getByRole("form", { name: "Send a message" });
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(new URL(request.url()).origin));
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByText("Enter your name")).toBeVisible(); // required fields stop it
  await expect(form.getByRole("status")).toHaveCount(0);
  await form.getByLabel("Full name").fill("Test Visitor");
  await form.getByLabel("Email", { exact: true }).fill("visitor@example.com");
  await form.getByLabel("Message").fill("Hello");
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByRole("status")).toContainText("Nothing was sent or saved.");
  expect(new Set(sent)).toEqual(new Set(["http://localhost:3101"])); // only to this website's own server
  expect(page.url()).not.toContain("visitor");
});

test("About says plainly that this is not a brokerage, and Sell promises no appraisal", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByText("Ahmadi Property is not a brokerage.")).toBeVisible();
  await page.goto("/sell");
  await expect(page.getByText(/not an\s+appraisal/)).toBeVisible();
});

test("the hero photograph loads, with a description", async ({ page }) => {
  await page.goto("/");
  const photo = page.getByRole("img", { name: /stone and dark wood house/ });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});

test("the agent's portrait loads, with a description", async ({ page }) => {
  await page.goto("/about");
  const photo = page.getByRole("img", { name: /Abdul Qadeer Ahmadi/ });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});
