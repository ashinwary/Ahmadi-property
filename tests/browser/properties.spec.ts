import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const scan = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const status = (page: Page) => page.getByRole("heading", { level: 2 }).getByRole("status");
const filters = (page: Page) => page.getByRole("search", { name: "Filter properties" });

for (const path of ["/properties", "/properties?view=list&location=oshawa", "/properties?view=map", "/properties?location=oshawa&max_price=400000", "/saved"]) {
  test(`${path}: accessible and fits at phone, tablet and desktop widths, and at 200% text`, async ({ page }) => {
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await overflow(page), `${width}px`).toBeLessThanOrEqual(0);
      expect(await scan(page), `${width}px`).toEqual([]);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(await overflow(page), "200% text").toBeLessThanOrEqual(0);
  });
}

test("search by place, price, type, beds and baths; the address is shareable and Back works", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties");
  await expect(status(page)).toHaveText("17 homes found");
  await filters(page).getByLabel("Location").selectOption("oshawa");
  await filters(page).getByLabel("Price up to").selectOption("800000");
  const button = filters(page).getByRole("button", { name: "Show homes" });
  await button.click();
  await expect(status(page)).toHaveText("2 homes found");
  await expect(page).toHaveURL("/properties?location=oshawa&max_price=800000");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Homes in Oshawa");
  await filters(page).getByLabel("Property type").selectOption("detached");
  await filters(page).getByLabel("Bedrooms").selectOption("4");
  await filters(page).getByLabel("Bathrooms").selectOption("3");
  await button.press("Enter");
  await expect(status(page)).toHaveText("1 home found");
  await expect(button).toBeFocused(); // keyboard users keep their place
  await page.goBack();
  await expect(status(page)).toHaveText("2 homes found");
  await expect(filters(page).getByLabel("Bedrooms")).toHaveValue("");
  await page.reload();
  await expect(status(page)).toHaveText("2 homes found");
  await page.getByRole("link", { name: "Remove highest price: Up to $800,000" }).click();
  await expect(status(page)).toHaveText("3 homes found");
  await expect(filters(page).getByLabel("Price up to")).toHaveValue("");
  await page.getByRole("link", { name: "Clear all" }).click();
  await expect(page).toHaveURL("/properties");
});

test("the homepage search leads to matching results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("search").getByLabel("Location").selectOption("clarington");
  await page.getByRole("search").getByRole("button", { name: "Search" }).click();
  await expect(status(page)).toHaveText("2 homes found");
  await expect(page.getByRole("article").first()).toContainText("Clarington");
});

test("no matches: honest, with a change that really works", async ({ page }) => {
  await page.goto("/properties?location=oshawa&max_price=400000&beds=2");
  await expect(status(page)).toHaveText("No homes match");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("link", { name: "See 3 homes by removing: Up to $400,000" }).click();
  await expect(status(page)).toHaveText("3 homes found");
});

test("grid, list, map and sorting keep the search; pages continue it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties?location=toronto");
  const view = page.getByRole("navigation", { name: "View" });
  await view.getByRole("link", { name: "List" }).click();
  await expect(page).toHaveURL("/properties?location=toronto&view=list");
  await page.getByLabel("Sort").selectOption("price_high");
  await expect(page).toHaveURL("/properties?location=toronto&sort=price_high&view=list");
  await expect(page.getByRole("article").first()).toContainText("$1,111,111");
  await filters(page).getByLabel("Location").selectOption("");
  await filters(page).getByRole("button", { name: "Show homes" }).click();
  await expect(page).toHaveURL("/properties?sort=price_high&view=list");
  await page.getByRole("link", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(5);
});

test("map: choosing a community, from the list or the drawing, shows its homes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/properties?view=map");
  await expect(page.getByRole("article")).toHaveCount(17);
  const list = page.getByRole("list", { name: "Communities with results" });
  await list.getByRole("button", { name: "Oshawa (3)" }).click();
  await expect(page.getByRole("heading", { name: "Homes in Oshawa" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByTestId("results-map").locator("g.cursor-pointer").last().click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await list.getByRole("button", { name: "All (17)" }).click();
  await expect(page.getByRole("article")).toHaveCount(17);
});

test("saving: kept after a reload, listed, removable, and tidy when a home is withdrawn", async ({ page }) => {
  await page.goto("/saved");
  await expect(page.getByText("You have not saved any homes yet.")).toBeVisible();
  await page.goto("/properties");
  const save = page.getByRole("button", { name: "Save Corner condominium" });
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("main").getByRole("link", { name: "Saved homes (1)" }).click();
  await expect(page).toHaveURL("/saved");
  await expect(page.getByRole("article")).toContainText("Corner condominium");
  await page.evaluate(() => localStorage.setItem("saved-homes", JSON.stringify(["demo-3", "demo-22"]))); // demo-22 is unverified
  await page.reload();
  await expect(page.getByText("1 saved home is no longer advertised")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove from my list" }).click();
  await expect(page.getByText("no longer advertised")).toHaveCount(0);
  await save.click();
  await expect(page.getByText("You have not saved any homes yet.")).toBeVisible();
});

test("saved homes: damaged storage and a failed connection are handled", async ({ page }) => {
  await page.goto("/saved");
  await page.evaluate(() => localStorage.setItem("saved-homes", "{not json"));
  await page.reload();
  await expect(page.getByText("You have not saved any homes yet.")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("saved-homes", '["demo-1"]'));
  await page.route("**/api/saved-homes**", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("could not be loaded");
  await page.unroute("**/api/saved-homes**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("phone: filters open, apply and close", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/properties");
  await expect(filters(page).getByLabel("Location")).toBeHidden();
  await filters(page).getByRole("button", { name: "Filters" }).click();
  await filters(page).getByLabel("Keyword").fill("workshop");
  await filters(page).getByRole("button", { name: "Show homes" }).click();
  await expect(status(page)).toHaveText("1 home found");
  await expect(filters(page).getByLabel("Location")).toBeHidden();
  await expect(filters(page).getByRole("button", { name: "Filters (1)" })).toBeVisible();
});

test("hidden homes, hidden prices and hostile addresses", async ({ page, request }) => {
  for (const path of ["/properties", "/properties?page=2", "/properties?status=sold", "/properties?status=unavailable", "/properties?view=map&q=hidden"]) {
    const html = await (await request.get(path)).text();
    expect(html.replaceAll("hidden", ""), path).not.toContain("Hidden:");
    expect(html, path).not.toContain("listPrice");
  }
  const sold = await (await request.get("/properties?status=sold")).text();
  expect(sold).toContain("Price not shown");
  expect(sold).not.toMatch(/888,888|888888/);
  expect(await (await request.get("/api/saved-homes?homes=demo-21,demo-22,demo-23,demo-24,../../etc")).json()).toEqual({ homes: [] });
  let ran = false;
  await page.exposeFunction("pwned", () => { ran = true; });
  await page.goto(`/properties?q=${encodeURIComponent('"><img src=x onerror=pwned()>')}&location=__proto__&type=constructor&page=-1`);
  await expect(status(page)).toHaveText("No homes match");
  expect(ran).toBe(false);
});

test("every demonstration home is labelled in every view", async ({ page }) => {
  for (const view of ["grid", "list", "map"]) {
    await page.goto(`/properties?view=${view}`);
    const cards = page.getByRole("article");
    await expect(page.getByRole("main").getByText("Demonstration property", { exact: true })).toHaveCount(await cards.count());
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the filter form still searches", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/properties?view=list");
    await filters(page).getByLabel("Location").selectOption("ajax");
    await filters(page).getByRole("button", { name: "Show homes" }).click();
    await expect(status(page)).toHaveText("1 home found");
    await expect(page.getByRole("link", { name: "List" })).toHaveAttribute("aria-current", "true");
  });
});
