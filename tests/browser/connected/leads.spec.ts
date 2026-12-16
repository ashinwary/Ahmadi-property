import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { standIn } from "../../stand-in/accounts";

// The contact form, the newsletter's double opt-in and the agent's alerts, connected to the Supabase stand-in (real
// migrations and rules) and the email stand-in (Resend's sending format; nothing is delivered).

test.describe.configure({ mode: "serial" });

const mail = "http://127.0.0.1:54397";
type Sent = { to: string[]; from: string; subject: string; text: string; headers?: Record<string, string>; idempotencyKey: string | null };
const emails = async () => (await (await fetch(`${mail}/__emails`)).json()) as Sent[];
const sql = async <T = Record<string, unknown>>(query: string, params: unknown[] = []) =>
  (await (await fetch(`${standIn.url}/__sql`, { method: "POST", body: JSON.stringify({ sql: query, params }) })).json()) as T[];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
// Playwright's patched Firefox crashes on in-page scripts in these pages (see DEVELOPMENT_LOG.md, Phase 11), so the
// scans run in Chrome and Safari's engine.
const violations = async (page: Page) => page.context().browser()?.browserType().name() === "firefox" ? []
  : (await new AxeBuilder({ page }).include("main").withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
const cronSecret = "stand-in only: another test value of 32+ characters";

let visitorNumber = 0;
test.beforeAll(async () => { await fetch(`${standIn.url}/__reset`, { method: "POST" }); });
test.beforeEach(async ({ page }) => {
  await fetch(`${mail}/__reset`, { method: "POST" });
  // Each test is its own visitor, so one test's sign-ups do not use up another's allowance.
  visitorNumber += 1;
  await page.setExtraHTTPHeaders({ "x-real-ip": `198.51.100.${visitorNumber}-${Date.now()}` });
});

const form = (page: Page) => page.getByRole("form", { name: "Send a message" });
const codeIn = (text: string, kind: "confirm" | "unsubscribe") => new RegExp(`/newsletter/${kind}\\?code=([A-Za-z0-9_-]{43})`).exec(text)![1]!;

test("a message is saved with its consent, the agent is alerted, and the newsletter waits for confirmation", async ({ page }) => {
  const email = `pat.${Date.now()}@example.test`;
  await page.goto("/contact");
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(form(page).getByText("Enter your name")).toBeVisible();
  await expect(form(page).getByRole("alert")).toContainText("Some details need attention");
  expect(await violations(page)).toEqual([]);

  await form(page).getByLabel("Full name").fill("Pat Example");
  await form(page).getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await form(page).getByLabel("Phone").fill("905 555 0100");
  await form(page).getByLabel("Message").fill("We are thinking of moving to Whitby next spring.");
  const newsletterBox = form(page).getByRole("checkbox", { name: /newsletter/ });
  await expect(newsletterBox).not.toBeChecked(); // never ticked for the visitor
  await newsletterBox.check();
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your message was received" })).toBeVisible();
  await expect(page.getByText("open the confirmation link we emailed you")).toBeVisible();

  const [lead] = await sql<{ id: number; full_name: string; phone: string; lead_type: string; source: string }>(
    "select id, full_name, phone, lead_type, source from public.leads where email = $1", [email]);
  expect(lead).toMatchObject({ full_name: "Pat Example", phone: "905 555 0100", lead_type: "general", source: "website_form" });
  expect(await sql("select purpose, method from public.consent_records where lead_id = $1", [lead!.id])).toEqual([{ purpose: "contact_request", method: "website_form" }]);
  expect(await sql("select status from public.newsletter_subscribers where email = $1", [email])).toEqual([{ status: "pending" }]);
  expect(await sql("select c.purpose, c.method from public.consent_records c join public.newsletter_subscribers s on s.id = c.subscriber_id where s.email = $1", [email]))
    .toEqual([{ purpose: "marketing_email", method: "contact_form" }]);

  // Two emails: the agent's alert (no contact details) and the visitor's confirmation request. No newsletter.
  await expect.poll(async () => (await emails()).length).toBe(2);
  const sent = await emails();
  const alert = sent.find((one) => one.to[0] === "agent@example.test")!;
  expect(alert.subject).toBe("New general lead from the website");
  expect(alert.text).toContain(`/admin/leads/${lead!.id}`);
  expect(alert.text).not.toContain(email);
  expect(alert.text).not.toContain("905");
  expect(alert.idempotencyKey).toMatch(/^lead-alert-\d+$/);
  const confirmation = sent.find((one) => one.to[0] === email)!;
  expect(confirmation.subject).toContain("Please confirm");
  expect(confirmation.headers?.["List-Unsubscribe"]).toMatch(/\/newsletter\/unsubscribe\?code=/);
  expect(await sql("select status from public.notification_outbox where reference_id = $1", [lead!.id])).toEqual([{ status: "sent" }]);

  // Opening the link changes nothing (email scanners open links); the button confirms.
  await page.goto(`/newsletter/confirm?code=${codeIn(confirmation.text, "confirm")}`);
  expect(await sql("select status from public.newsletter_subscribers where email = $1", [email])).toEqual([{ status: "pending" }]);
  await page.getByRole("button", { name: "Confirm my subscription" }).click();
  await expect(page.getByRole("status")).toContainText("You are subscribed");
  expect(await sql("select status from public.newsletter_subscribers where email = $1", [email])).toEqual([{ status: "confirmed" }]);

  await page.goto(`/newsletter/unsubscribe?code=${codeIn(confirmation.text, "unsubscribe")}`);
  await page.getByRole("button", { name: "Unsubscribe" }).click();
  await expect(page.getByRole("status")).toContainText("You are unsubscribed");
  expect(await sql("select status from public.newsletter_subscribers where email = $1", [email])).toEqual([{ status: "unsubscribed" }]);
  expect(await sql("select count(*)::int as n from public.consent_records c join public.newsletter_subscribers s on s.id = c.subscriber_id where s.email = $1 and c.withdrawn_at is null", [email])).toEqual([{ n: 0 }]);
  expect((await emails()).length).toBe(2);
});

test("a message without the newsletter box ticked sends no email to the visitor", async ({ page }) => {
  const email = `quiet.${Date.now()}@example.test`;
  await page.goto("/contact?topic=seller");
  await expect(form(page).getByLabel("What is it about?")).toHaveValue("seller");
  await form(page).getByLabel("Full name").fill("Sam Seller");
  await form(page).getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await form(page).getByLabel("Message").fill("What is involved in listing a house in Ajax?");
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your message was received" })).toBeVisible();
  await expect.poll(async () => (await emails()).length).toBe(1);
  expect((await emails())[0]!.to).toEqual(["agent@example.test"]);
  expect((await emails())[0]!.subject).toBe("New seller lead from the website");
  expect(await sql("select count(*)::int as n from public.newsletter_subscribers where email = $1", [email])).toEqual([{ n: 0 }]);
});

test("a viewing request from a home's page reaches the agent as a viewing request", async ({ page }) => {
  const email = `viewer.${Date.now()}@example.test`;
  await page.goto("/properties/demo-2");
  await page.getByRole("link", { name: "Request a viewing" }).click();
  await form(page).getByLabel("Full name").fill("Val Viewer");
  await form(page).getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await form(page).getByLabel("Days and times that suit you").fill("Saturday morning");
  await form(page).getByRole("button", { name: "Send viewing request" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your viewing request was received" })).toContainText("Nothing is booked until then");
  expect(await sql("select a.kind, a.preferred_times, p.slug from public.appointment_requests a join public.leads l on l.id = a.lead_id join public.properties p on p.id = a.property_id where l.email = $1", [email]))
    .toEqual([{ kind: "viewing", preferred_times: "Saturday morning", slug: "demo-2" }]);
  await expect.poll(async () => (await emails())[0]?.subject).toBe("New viewing request from the website");
});

test("when email is down the lead is still saved, and the scheduled job sends the alert later", async ({ page, request }) => {
  const email = `outage.${Date.now()}@example.test`;
  await fetch(`${mail}/__fail?count=1`);
  await page.goto("/contact");
  await form(page).getByLabel("Full name").fill("Olive Outage");
  await form(page).getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await form(page).getByLabel("Message").fill("Hello");
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your message was received" })).toBeVisible();
  const lead = `(select id from public.leads where email = '${email}')`;
  await expect.poll(async () => (await sql(`select last_error from public.notification_outbox where reference_id = ${lead}`))[0]).toEqual({ last_error: "status 503" });
  expect(await emails()).toEqual([]);

  expect((await request.get("/api/cron/notifications")).status()).toBe(403);
  expect((await request.get("/api/cron/notifications", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(403);
  await sql(`update public.notification_outbox set next_attempt_at = now() where reference_id = ${lead}`);
  const run = await request.get("/api/cron/notifications", { headers: { Authorization: `Bearer ${cronSecret}` } });
  expect(await run.json()).toMatchObject({ sent: 1, failed: 0 });
  expect(await sql(`select status, attempts from public.notification_outbox where reference_id = ${lead}`)).toEqual([{ status: "sent", attempts: 2 }]);
  expect((await emails()).map((one) => one.to[0])).toEqual(["agent@example.test"]);
});

test("the homepage newsletter needs the box ticked and sends only a confirmation request", async ({ page }) => {
  const email = `reader.${Date.now()}@example.test`;
  await page.goto("/");
  const newsletter = page.getByRole("form", { name: "Newsletter" });
  await newsletter.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await newsletter.getByRole("button", { name: "Sign up for the newsletter" }).click();
  await expect(newsletter.getByText("Tick the box to agree to receive the newsletter")).toBeVisible();
  expect(await emails()).toEqual([]);
  await newsletter.getByRole("checkbox").check();
  await newsletter.getByRole("button", { name: "Sign up for the newsletter" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Check your email" })).toBeVisible();
  await expect.poll(async () => (await emails()).length).toBe(1);
  expect((await emails())[0]!.to).toEqual([email]);

  // Signing up again with a confirmed address gives the same answer and sends nothing.
  await page.goto(`/newsletter/confirm?code=${codeIn((await emails())[0]!.text, "confirm")}`);
  await page.getByRole("button", { name: "Confirm my subscription" }).click();
  await expect(page.getByRole("status")).toContainText("You are subscribed");
  await page.goto("/");
  await page.getByRole("form", { name: "Newsletter" }).getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByRole("form", { name: "Newsletter" }).getByRole("checkbox").check();
  await page.getByRole("form", { name: "Newsletter" }).getByRole("button", { name: "Sign up for the newsletter" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Check your email" })).toBeVisible();
  expect((await emails()).length).toBe(1);
});

test("a link that does not work says so, and the pages pass the accessibility scan", async ({ page }) => {
  for (const kind of ["confirm", "unsubscribe"] as const) {
    await page.goto(`/newsletter/${kind}?code=${"x".repeat(43)}`);
    await page.getByRole("button", { name: kind === "confirm" ? "Confirm my subscription" : "Unsubscribe" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("This link does not work");
    expect(await violations(page)).toEqual([]);
  }
});

test("a valuation consultation request is saved as a request and reaches the agent", async ({ page }) => {
  const email = `owner.${Date.now()}@example.test`;
  await page.goto("/consultation?about=selling");
  const consultation = page.getByRole("form", { name: "Request a consultation" });
  await consultation.getByLabel("Full name").fill("Olivia Owner");
  await consultation.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await consultation.getByLabel("Days and times that suit you").fill("Saturday morning at the house");
  await consultation.getByRole("button", { name: "Request a consultation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your consultation request was received" })).toContainText("Nothing is booked until then");
  expect(await sql("select l.lead_type, l.source, a.kind, a.status, a.preferred_times from public.leads l join public.appointment_requests a on a.lead_id = l.id where l.email = $1", [email]))
    .toEqual([{ lead_type: "seller", source: "valuation_request", kind: "valuation_consultation", status: "requested", preferred_times: "Saturday morning at the house" }]);
  await expect.poll(async () => (await emails())[0]?.subject).toBe("New valuation consultation request from the website");
});

test("the daily clean-up runs only for the scheduler, and reports counts only", async ({ request }) => {
  expect((await request.get("/api/cron/retention")).status()).toBe(403);
  expect((await request.get("/api/cron/retention", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(403);
  const run = await request.get("/api/cron/retention", { headers: { Authorization: `Bearer ${cronSecret}` } });
  expect(run.status()).toBe(200);
  expect(Object.values(await run.json()).every((value) => typeof value === "number")).toBe(true);
});
