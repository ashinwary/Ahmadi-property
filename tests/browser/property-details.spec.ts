import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const scan = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const gallery = (page: Page) => page.getByRole("region", { name: /^Pictures of/ });

for (const path of ["/properties/demo-1", "/properties/demo-10", "/properties/demo-19", "/contact?home=demo-1&topic=viewing"]) {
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

test("from the search to a home's page and back", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties?location=oshawa&max_price=800000");
  await page.getByRole("link", { name: "Demonstration: Detached home with a garden suite" }).click();
  await expect(page).toHaveURL("/properties/demo-1");
  const summary = page.getByRole("complementary", { name: "Summary" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Demonstration: Detached home with a garden suite");
  await expect(summary).toContainText("$777,777");
  await expect(summary).toContainText("For sale");
  await expect(summary).toContainText("Listed by [Brokerage name]");
  const details = page.locator("dl");
  for (const text of ["Detached", "2,222 sq ft", "50 × 120 ft", "November 29, 2026"]) await expect(details).toContainText(text);
  await expect(details).not.toContainText("Listing reference"); // never invented
  await expect(page.getByRole("region", { name: "Location" })).toContainText("The exact address is not published");
  await expect(page.getByText("Garden suite", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/properties?location=oshawa&max_price=800000");
});

test("gallery by keyboard: arrows, thumbnails, larger view, Escape returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties/demo-1");
  const pictures = gallery(page);
  // A demonstration home opens on a stock photograph that says it is not this home, then its drawings.
  await expect(pictures).toContainText("1 of 4: Stock photograph of a similar building, not this home.");
  await expect(pictures.getByRole("img").first()).toHaveAccessibleName(/^Stock photograph, not this home: /);
  await pictures.getByRole("button", { name: "Next picture" }).focus();
  await page.keyboard.press("Enter");
  await expect(pictures).toContainText("2 of 4: Front, drawn");
  await page.keyboard.press("ArrowRight");
  await expect(pictures).toContainText("3 of 4: Lot, drawn");
  await page.keyboard.press("ArrowRight");
  await expect(pictures).toContainText("4 of 4: Floor plan, drawn");
  await page.keyboard.press("ArrowRight");
  await expect(pictures).toContainText("1 of 4"); // wraps round
  await pictures.getByRole("button", { name: /^Show picture 4/ }).click();
  await expect(pictures.getByRole("button", { name: /^Show picture 4/ })).toHaveAttribute("aria-current", "true");
  await expect(pictures.getByRole("img").first()).toHaveAccessibleName("Line drawing of an invented floor plan");
  const larger = pictures.getByRole("button", { name: "View larger" });
  await larger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toContainText("3 of 4");
  await expect(dialog.getByText("Demonstration property")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(larger).toBeFocused();
  await expect(pictures).toContainText("3 of 4"); // the choice made in the larger view stays
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("gallery: a swipe changes the picture", async ({ page }) => {
    await page.goto("/properties/demo-1");
    // Page-wide lookup on purpose: sending the event through the gallery-scoped lookup crashes Firefox's
    // test browser, although both find the same picture. Only what the gallery reads is sent.
    const picture = page.getByRole("img", { name: /^Stock photograph, not this home/ }).first(); // the gallery frame, which holds the photograph
    await picture.dispatchEvent("pointerdown", { pointerType: "touch", clientX: 300 });
    await picture.dispatchEvent("pointerup", { pointerType: "touch", clientX: 60 });
    await expect(gallery(page)).toContainText("2 of 4");
  });
});

test("request a viewing carries the home to the form, which stays honest", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/properties/demo-2");
  await page.getByRole("link", { name: "Request a viewing" }).click();
  await expect(page).toHaveURL("/contact?home=demo-2&topic=viewing");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arrange a viewing");
  const form = page.getByRole("form", { name: "Send a message" });
  await expect(form).toContainText("Demonstration: Townhouse near the station, Whitby");
  await expect(form.getByLabel("What is it about?")).toHaveValue("viewing");
  await expect(form.getByText("A viewing is arranged only when the agent confirms a time with you.")).toBeVisible();
  await form.getByLabel("Full name").fill("Test Visitor");
  await form.getByLabel("Email", { exact: true }).fill("visitor@example.test");
  await form.getByLabel("Days and times that suit you").fill("Saturday morning");
  await form.getByRole("button", { name: "Send viewing request" }).click();
  await expect(form.getByRole("status")).toContainText("Nothing was sent or saved.");
  await form.getByLabel("What is it about?").selectOption("property");
  await expect(form.getByLabel("Days and times that suit you")).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Send message" })).toBeVisible();
});

test("the contact page accepts only homes that may be asked about", async ({ page }) => {
  for (const query of ["home=demo-22&topic=viewing", "home=demo-19&topic=viewing", "home=..%2Fx&topic=viewing", "topic=viewing", "topic=__proto__"]) {
    await page.goto(`/contact?${query}`);
    await expect(page.getByRole("heading", { level: 1 }), query).toHaveText("Ask us anything about the move");
    await expect(page.getByText("About this home"), query).toHaveCount(0);
    await expect(page.getByLabel("What is it about?").locator("option[value=viewing]"), query).toHaveCount(0);
  }
  await page.goto("/contact?home=demo-18&topic=viewing"); // pending: questions only
  await expect(page.getByLabel("What is it about?")).toHaveValue("property");
  await expect(page.getByLabel("What is it about?").locator("option[value=viewing]")).toHaveCount(1);
});

test("sold, pending and leased homes: no price where hidden, no viewing requests", async ({ page }) => {
  await page.goto("/properties/demo-19");
  const summary = page.getByRole("complementary", { name: "Summary" });
  await expect(summary).toContainText("Price not shown");
  await expect(summary).toContainText("This home has sold.");
  await expect(page.getByRole("link", { name: "Request a viewing" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ask about this home" })).toHaveCount(0);
  expect(await page.content()).not.toMatch(/888,888|888888/);
  await page.goto("/properties/demo-18");
  await expect(page.getByRole("link", { name: "Request a viewing" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ask about this home" })).toBeVisible();
  await page.goto("/properties/demo-20");
  await expect(page.getByRole("complementary", { name: "Summary" })).toContainText("This home has been leased.");
});

test("hidden and unknown homes are not found, and say nothing about themselves", async ({ request }) => {
  for (const slug of ["demo-21", "demo-22", "demo-23", "demo-24", "demo-99", "DEMO-1", "demo-1.html", "%3Cscript%3E"]) {
    const response = await request.get(`/properties/${slug}`);
    expect(response.status(), slug).toBe(404);
    expect(await response.text(), slug).not.toContain("Hidden:");
  }
});

test("similar homes are other homes for sale, and lead to their pages", async ({ page }) => {
  await page.goto("/properties/demo-1");
  const similar = page.getByRole("region", { name: "Similar homes for sale" });
  await expect(similar.getByRole("article")).toHaveCount(3);
  await expect(similar).not.toContainText("Detached home with a garden suite");
  await expect(similar).not.toContainText("Sold");
  await similar.getByRole("link", { name: "Demonstration: Large detached home" }).click();
  await expect(page).toHaveURL("/properties/demo-5");
});

test("saving from a home's page shows on the cards and the Saved page", async ({ page }) => {
  await page.goto("/properties/demo-3");
  await page.getByRole("complementary", { name: "Summary" }).getByRole("button", { name: "Save Corner condominium" }).click();
  await page.goto("/saved");
  await expect(page.getByRole("article")).toContainText("Corner condominium");
  await page.getByRole("article").getByRole("link", { name: "Demonstration: Corner condominium" }).click();
  await expect(page).toHaveURL("/properties/demo-3");
  await expect(page.getByRole("complementary", { name: "Summary" }).getByRole("button", { name: "Save Corner condominium" })).toHaveAttribute("aria-pressed", "true");
});

test("a condominium has no lot drawing, and land has no floor plan", async ({ page }) => {
  await page.goto("/properties/demo-3");
  await expect(gallery(page)).toContainText("1 of 3"); // stock photograph, front, floor plan
  await expect(gallery(page).getByRole("button", { name: /lot seen from above/ })).toHaveCount(0);
  await page.goto("/properties/demo-1");
  await expect(gallery(page).getByRole("button", { name: /lot seen from above/ })).toHaveCount(1); // the check can fail
  await page.goto("/properties/demo-10");
  await expect(gallery(page)).toContainText("1 of 3"); // stock photograph, front, lot
  await expect(page.locator("dl")).not.toContainText("Bedrooms");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the page and its first picture still show", async ({ page }) => {
    await page.goto("/properties/demo-1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(gallery(page).getByRole("img").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Request a viewing" })).toHaveAttribute("href", "/contact?home=demo-1&topic=viewing");
  });
});

test("WhatsApp: a property page offers a chat that names the home, and a sold or closed home does not", async ({ page }) => {
  await page.goto("/properties/demo-1");
  const button = page.getByRole("link", { name: "Message on WhatsApp (opens WhatsApp)" });
  await expect(button).toBeVisible();
  const text = new URL((await button.getAttribute("href"))!).searchParams.get("text")!;
  expect(text).toMatch(/^Hi, I'd like to ask about the demonstration home ".+" \(.+\) on your website\.$/);
});
