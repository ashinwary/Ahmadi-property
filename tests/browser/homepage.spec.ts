import AxeBuilder from "@axe-core/playwright";
import { identity } from "../../src/config/identity";
import { socialLinks } from "../../src/config/navigation";
import { expect, test, type Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const scan = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [320, 390, 768, 1024, 1168, 1440, 1920]) {
  test(`${width}px: accessible, no sideways scrolling, one menu`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(await scan(page)).toEqual([]);
    const wide = width >= 1168;
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible({ visible: !wide });
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(wide ? 1 : 0);
  });
}

test("every homepage section from the brief is present, in order", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find Your Place. Build Your Future.");
  expect(await page.locator("main h2").allTextContents()).toEqual([
    "Featured properties", "Discover Durham Region", "Beyond Durham", "Find your dream home", "Selling your property",
    "Why choose Ahmadi Property?", "Meet your real estate agent", "Ahmadi AI, your personal property advisor",
    "Client testimonials", "Schedule a consultation", "Contact information", "Newsletter",
  ]);
});

test("every link on the homepage opens a page", async ({ page, request }) => {
  await page.goto("/");
  const links = await page.locator("a[href]").evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")!))]);
  const internal = links.filter((href) => href.startsWith("/"));
  expect(internal.length).toBeGreaterThan(20);
  for (const area of ["durham-region", "toronto", "york-region", "peel-region", "halton-region", "niagara-region", "waterloo-region", "oxford-county"]) {
    expect(internal, area).toContain(`/communities/${area}`); // every area is one click from the home page
  }
  // Phone, email and WhatsApp links are checked by the honesty test; nothing else may leave the site.
  const social = socialLinks.map(({ href }) => href);
  expect(links.filter((href) => !/^(\/|#|tel:|mailto:|https:\/\/wa\.me\/14164710680$)/.test(href) && !social.includes(href))).toEqual([]);
  for (const href of internal) expect((await request.get(href)).status(), href).toBe(200);
});

test("phone menu: opens, keeps the page behind out of reach, closes on Escape, returns focus, navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Menu" });
  await open.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await expect(menu).toContainText(identity.brokerageName);
  await expect(menu.getByRole("link")).toHaveCount(8);
  expect(await scan(page)).toEqual([]);
  expect(await page.evaluate(() => document.activeElement?.closest("dialog") !== null)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await menu.getByRole("link", { name: "Sell" }).click();
  await expect(page).toHaveURL("/sell");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Start with a price you can defend");
});

test("phone menu closes when the screen becomes wide", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator("dialog")).not.toHaveAttribute("open");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
});

test("the current page is marked in the menu", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const current = page.getByRole("navigation", { name: "Main" }).locator('[aria-current="page"]');
  await page.goto("/");
  await expect(current).toHaveText("Home");
  await page.goto("/communities/oshawa");
  await expect(current).toHaveText("Communities");
});

test("search puts the visitor's choices in the web address", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const search = page.getByRole("search");
  await expect(search.getByLabel("Property type")).toBeHidden();
  await search.getByRole("button", { name: "More filters" }).click();
  await search.getByLabel("Location").selectOption("oshawa");
  await search.getByLabel("Price up to").selectOption("800000");
  await search.getByLabel("Property type").selectOption("townhouse");
  await search.getByRole("button", { name: "Search" }).click();
  await page.waitForURL(/\/properties\?/);
  const query = new URL(page.url()).searchParams;
  expect([query.get("location"), query.get("max_price"), query.get("type")]).toEqual(["oshawa", "800000", "townhouse"]);
});

test("map selection changes the community link", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("list", { name: "Places in Durham Region" }).getByRole("button", { name: "Oshawa" }).click();
  await page.getByRole("link", { name: "Explore Oshawa" }).click();
  await expect(page).toHaveURL("/communities/oshawa");
});

test("newsletter form: without a database it says plainly that nothing was sent", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Newsletter" });
  await expect(form.getByRole("checkbox")).not.toBeChecked();
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(new URL(request.url()).origin));
  await form.getByRole("textbox", { name: "Email" }).fill("visitor@example.com");
  await form.getByRole("checkbox").check();
  await form.getByRole("button").click();
  await expect(form.getByRole("status")).toContainText("Nothing was sent or saved.");
  expect(new Set(sent)).toEqual(new Set(["http://localhost:3101"])); // only to this website's own server
  expect(page.url()).not.toContain("visitor");
});

test("honesty rules: demonstration labels, no invented chat, only the real phone number and email", async ({ page }) => {
  await page.goto("/");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) await expect(card.getByText("Demonstration property")).toBeVisible();
  await expect(page.getByRole("button", { name: /chat|ask/i })).toHaveCount(0);
  const contacts = await page.locator('a[href^="tel:"], a[href^="mailto:"]').evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")))]);
  expect(contacts.sort()).toEqual([`mailto:${identity.email}`, "tel:4164710680"]);
  // WhatsApp opens a chat with the same number, in a new tab, and sends nothing by itself.
  const whatsapp = page.locator('a[href^="https://wa.me/"]');
  expect([...new Set(await whatsapp.evaluateAll((all) => all.map((a) => a.getAttribute("href"))))]).toEqual(["https://wa.me/14164710680"]);
  for (const link of await whatsapp.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  // The owner's YouTube and TikTok pages, in the footer, in a new tab.
  const footer = page.getByRole("contentinfo");
  for (const { href, label } of socialLinks) {
    const link = footer.getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(page.getByRole("banner")).toContainText(identity.brokerageName);
  await expect(page.getByRole("contentinfo")).toContainText(identity.brokerageName);
});

test("skip link, unknown page, and text at 200%", async ({ page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  const missing = await page.goto("/no-such-page");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We could not find that page");
});
