import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { standIn } from "../../stand-in/accounts";

// Accessibility scans of the chat panel on a fresh page, at desktop and phone widths, including a conversation
// restored from the server. Not run in Firefox: see advisor.spec.ts.
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).include("[role=dialog]").withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);

test.beforeEach(async () => {
  await fetch(`${standIn.url}/__sql`, { method: "POST", body: JSON.stringify({ sql: "delete from public.rate_limits", params: [] }) });
});

test.skip(({ browserName }) => browserName === "firefox", "Playwright's Firefox build crashes on in-page scripts here; see advisor.spec.ts");

for (const width of [1280, 360]) {
  test(`the notice, a reply with cards and a request form pass the scan at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Ask Ahmadi AI" }).click();
    const panel = page.getByRole("dialog", { name: "Ahmadi AI" });
    await expect(panel.getByRole("heading", { name: "Ahmadi AI" })).toBeFocused();
    expect(await violations(page)).toEqual([]);

    for (const text of ["Find me a home in Oshawa", "Please have someone contact me"]) {
      const reply = page.waitForResponse("**/api/advisor/messages");
      await panel.getByLabel("Message to Ahmadi AI").fill(text);
      await panel.getByLabel("Message to Ahmadi AI").press("Enter");
      await (await reply).finished();
    }
    await expect(panel.getByRole("form", { name: "Ask the agent to contact you" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Ask Ahmadi AI" }).click();
    await expect(panel.getByRole("list", { name: "Homes found" })).toBeVisible();
    await expect(panel.getByRole("form", { name: "Ask the agent to contact you" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
}
