import { expect, test } from "@playwright/test";

// Without an AI provider account the chat is not offered at all, rather than shown as something that does not work.
test("without an AI account the chat is not offered, and its addresses refuse politely", async ({ page }) => {
  const status = page.waitForResponse("**/api/advisor");
  await page.goto("/");
  expect(await (await status).json()).toEqual({ available: false });
  await expect(page.getByRole("button", { name: "Ask Ahmadi AI" })).toHaveCount(0);
  const origin = { Origin: "http://localhost:3101" };
  expect((await page.request.post("/api/advisor", { headers: origin, data: { acceptNotice: true } })).status()).toBe(503);
  expect((await page.request.post("/api/advisor/messages", { headers: origin, data: { text: "hi" } })).status()).toBe(503);
});
