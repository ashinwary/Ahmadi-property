import AxeBuilder from "@axe-core/playwright";
import { identity } from "../../src/config/identity";
import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1024, 1440, 1920];

for (const width of widths) {
  test(`${width}px: no accessibility violations or sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/design-system");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}

test("text at 200% does not cause sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/design-system");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("no errors, and nothing is loaded from another site", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("request", (request) => {
    if (!request.url().startsWith("http://localhost:3101") && !request.url().startsWith("data:")) problems.push(request.url());
  });
  await page.goto("/design-system", { waitUntil: "networkidle" });
  expect(problems).toEqual([]);
});

test("map: places can be chosen by keyboard and by clicking the drawing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/design-system");
  const list = page.getByRole("list", { name: "Places in Durham Region" });
  await expect(list.getByRole("button")).toHaveCount(11);
  const brooklin = list.getByRole("button", { name: "Brooklin" });
  await brooklin.focus();
  await page.keyboard.press("Enter");
  await expect(brooklin).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Part of Whitby")).toBeVisible();
  await page.locator('[data-place="scugog"]').click();
  await expect(list.getByRole("button", { name: "Scugog" })).toHaveAttribute("aria-pressed", "true");
  await expect(brooklin).toHaveAttribute("aria-pressed", "false");
  const areas = page.getByRole("list", { name: "Areas we cover" });
  await expect(areas.getByRole("button")).toHaveCount(8);
  await areas.getByRole("button", { name: "Oxford County" }).click();
  await expect(page.getByRole("link", { name: "Explore Oxford County" })).toHaveAttribute("href", "/communities/oxford-county");
});

test("map water lines are visible after scrolling, and at once with reduced motion", async ({ page }) => {
  const outer = page.locator(".map-water g").first();
  await page.goto("/design-system");
  await outer.scrollIntoViewIfNeeded();
  await expect(outer).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(outer).toHaveCSS("animation-name", "none");
});

test("honesty rules: demonstration labels, brokerage name, unticked consent, not indexed", async ({ page }) => {
  await page.goto("/design-system");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card.getByText("Demonstration property")).toBeVisible();
    await expect(card.getByRole("heading")).toContainText("Demonstration:");
  }
  await expect(page.getByRole("banner")).toContainText(identity.brokerageName);
  await expect(page.getByRole("contentinfo")).toContainText(identity.brokerageName);
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("form errors are linked to their field", async ({ page }) => {
  await page.goto("/design-system");
  const email = page.getByRole("textbox", { name: "Email" });
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription(/Enter a full email address/);
});
