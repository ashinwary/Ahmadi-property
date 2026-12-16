import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { stat } from "node:fs/promises";
import sharp from "sharp";
import { accounts, standIn, standInPassword } from "../../stand-in/accounts";
import { totp } from "../../stand-in/totp";

// The dashboard against the Supabase stand-in: real migrations and access rules, imitation login and storage.
test.describe.configure({ mode: "serial" });

type Account = (typeof accounts)[keyof typeof accounts];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
// Playwright's Firefox build can crash a page some time after axe runs in it, so Firefox scans a copy in its own tab.
const scan = async (page: Page) => {
  if (page.context().browser()?.browserType().name() !== "firefox") return violations(page);
  const copy = await page.context().newPage();
  try {
    await copy.goto(page.url());
    return await violations(copy);
  } finally {
    await copy.close();
  }
};
const sql = async <T = Record<string, unknown>>(query: string, params: unknown[] = []) =>
  (await (await fetch(`${standIn.url}/__sql`, { method: "POST", body: JSON.stringify({ sql: query, params }) })).json()) as T[];
const outbox = async () => (await (await fetch(`${standIn.url}/__outbox`)).json()) as { to: string; type: string; tokenHash: string }[];

// Passwords changed by earlier tests in this file.
const changed = new Map<string, string>();

// These journeys sign in far more often than a person would. The attempt limits are tested on their own below, so
// their counters are cleared before each sign-in here.
const clearAttemptCounts = () => sql("delete from public.rate_limits where bucket_key like 'auth-%' or bucket_key like 'code-%' or bucket_key like 'reset-%'");
async function signIn(page: Page, account: Account, password = changed.get(account.email) ?? standInPassword) {
  await clearAttemptCounts();
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
async function enterCode(page: Page, secret: string) {
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: /Continue|Finish set-up/ }).click();
}
async function signInFully(page: Page, account: Account) {
  await signIn(page, account);
  await expect(page).toHaveURL(/\/admin\/verify$/);
  await enterCode(page, account.secret!);
  await expect(page.getByRole("heading", { level: 1, name: `Hello, ${account.name}` })).toBeVisible();
}

test.beforeAll(async () => {
  await fetch(`${standIn.url}/__reset`, { method: "POST" });
  changed.clear();
});

test.describe("signing in", () => {
  test("every dashboard address needs a login, and the pages are never indexed or cached", async ({ page }) => {
    for (const path of ["/admin", "/admin/leads", "/admin/listings/1", "/admin/admins"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/admin\/sign-in$/);
    }
    const response = await page.request.get("/admin/sign-in");
    expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await scan(page)).toEqual([]);
  });

  test("after 10 wrong passwords from one visitor, even the right one waits 15 minutes, with the same message for any email", async ({ page }) => {
    await clearAttemptCounts();
    await page.goto("/admin/sign-in");
    for (let i = 0; i < 10; i++) {
      await page.getByLabel("Email", { exact: true }).fill(accounts.owner.email);
      await page.getByLabel("Password").fill(`wrong ${i}`);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByLabel("Password")).toHaveValue(""); // the answer has come back
      await expect(page.getByRole("main").getByRole("alert")).toHaveText("That email and password do not match a dashboard login.");
    }
    for (const email of [accounts.owner.email, "nobody@example.test"]) {
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password").fill(standInPassword);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByLabel("Password")).toHaveValue("");
      await expect(page.getByRole("main").getByRole("alert")).toHaveText("Too many attempts. Wait 15 minutes, then try again.");
    }
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
    await clearAttemptCounts();
  });

  test("a wrong password, a login without admin access, and a removed admin are all refused", async ({ page }) => {
    await signIn(page, accounts.owner, "not the password");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("That email and password do not match a dashboard login.");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue(accounts.owner.email);

    await signIn(page, accounts.stranger);
    await expect(page.getByRole("heading", { name: "No dashboard access" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();

    await signIn(page, accounts.former);
    await expect(page.getByRole("heading", { name: "No dashboard access" })).toBeVisible();
    await page.goto("/admin/leads");
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
  });

  test("the code step cannot be skipped, and a wrong code is explained", async ({ page }) => {
    await signIn(page, accounts.staff);
    await expect(page).toHaveURL(/\/admin\/verify$/);
    await page.goto("/admin/leads");
    await expect(page).toHaveURL(/\/admin\/verify$/);
    await page.getByLabel("6-digit code").fill(totp(accounts.staff.secret!) === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("That code did not work");
    expect(await scan(page)).toEqual([]);
    await enterCode(page, accounts.staff.secret!);
    await expect(page.getByRole("heading", { name: `Hello, ${accounts.staff.name}` })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: "Admins" })).toHaveCount(0);
  });

  test("a first sign-in sets up an authenticator app", async ({ page }) => {
    await signIn(page, accounts.newcomer);
    await expect(page).toHaveURL(/\/admin\/security$/);
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await page.getByText("Cannot scan? Enter a key instead").click();
    const secret = (await page.getByLabel("Set-up key").textContent())!.trim();
    expect(await scan(page)).toEqual([]);
    await page.getByLabel("6-digit code").fill(totp(secret));
    await page.getByRole("button", { name: "Finish set-up" }).click();
    await expect(page.getByRole("heading", { name: `Hello, ${accounts.newcomer.name}` })).toBeVisible();
  });

  test("a forgotten password is replaced through an emailed link, with the code asked first", async ({ page }) => {
    await page.goto("/admin/forgot-password");
    await page.getByLabel("Email", { exact: true }).fill(accounts.staff.email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("status")).toContainText("Check your email");
    const link = (await outbox()).findLast((mail) => mail.to === accounts.staff.email && mail.type === "recovery")!;
    await page.goto(`/admin/auth/confirm?token_hash=${link.tokenHash}&type=recovery`);
    await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm the new password").fill("short");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("at least 12 characters");
    await page.getByLabel("New password", { exact: true }).fill("a brand new staff passphrase");
    await page.getByLabel("Confirm the new password").fill("a brand new staff passphrase");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page).toHaveURL(/\/admin\/verify\?next=password$/);
    await enterCode(page, accounts.staff.secret!);
    await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("a brand new staff passphrase");
    await page.getByLabel("Confirm the new password").fill("a brand new staff passphrase");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page.getByRole("heading", { name: `Hello, ${accounts.staff.name}` })).toBeVisible();
    changed.set(accounts.staff.email, "a brand new staff passphrase");
    // A used link does not work twice.
    await page.context().clearCookies();
    await page.goto(`/admin/auth/confirm?token_hash=${link.tokenHash}&type=recovery`);
    await expect(page).toHaveURL(/\/admin\/sign-in\?link=expired$/);
  });
});

test.describe("listings", () => {
  test("a listing goes from draft to the public site with a photograph, and leaves it when sold", async ({ page }, info) => {
    await signInFully(page, accounts.owner);
    await page.getByRole("link", { name: "Add a listing" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Add a listing" })).toBeVisible();
    await expect(page).toHaveTitle(/Add a listing/);
    expect(await scan(page)).toEqual([]);

    // Problems are explained per field, and nothing typed is lost.
    await page.getByLabel("Title").fill("Lakeside bungalow with a sunroom");
    await page.getByLabel("List price").fill("a lot");
    await page.getByRole("button", { name: "Add listing" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Some details need attention");
    await expect(page.getByText("Enter the list price in dollars")).toBeVisible();
    await expect(page.getByText("Choose a community.")).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Lakeside bungalow with a sunroom");

    await page.getByLabel("List price").fill("$829,000");
    await page.getByLabel("Community").selectOption({ label: "Whitby" });
    await page.getByLabel(/^Bedrooms/).fill("3");
    await page.getByLabel("Features").fill("Sunroom\nWalk to the lake");
    await page.getByLabel("Listing brokerage").fill("Test Realty Inc., Brokerage");
    await page.getByLabel("Status").selectOption("active");
    await page.getByRole("button", { name: "Add listing" }).click();
    await expect(page.getByText("Listing added.")).toBeVisible();
    const id = /\/admin\/listings\/(\d+)/.exec(page.url())![1];

    // A photograph: location and camera details are removed, and it is resized.
    const original = info.outputPath("camera.jpg");
    await sharp({ create: { width: 3200, height: 2400, channels: 3, background: "#8fa3b5" } })
      .withExif({ IFD0: { Make: "TestCamera", Model: "Phone 1", Copyright: "Seller" } }).jpeg().toFile(original);
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const upload = page.locator("form").filter({ has: page.getByRole("heading", { name: "Add a photograph" }) });
    await upload.getByLabel("Photograph").setInputFiles(original);
    await upload.getByLabel("Description").fill("Front of the bungalow from the street");
    await upload.getByRole("button", { name: "Upload photograph" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Photograph added." })).toBeVisible();
    const [{ storage_path: path } = { storage_path: "" }] = await sql<{ storage_path: string }>("select storage_path from public.property_images where property_id = $1", [Number(id)]);
    const stored = Buffer.from(await (await fetch(`${standIn.url}/__file?key=property-images/${path}`)).arrayBuffer());
    const metadata = await sharp(stored).metadata();
    expect([metadata.format, metadata.width, metadata.exif]).toEqual(["webp", 2400, undefined]);
    await expect(page.getByRole("img", { name: "Front of the bungalow from the street" })).toBeVisible();

    // A photograph too large for the hosting (4.5 MB) is made smaller in the browser first, and stays upright.
    const large = info.outputPath("large.jpg");
    const noise = Buffer.alloc(2600 * 1950 * 3);
    for (let i = 0; i < noise.length; i += 1) noise[i] = (i * 2654435761) >>> 24;
    await sharp(noise, { raw: { width: 2600, height: 1950, channels: 3 } }).withMetadata({ orientation: 6 }).jpeg({ quality: 97, chromaSubsampling: "4:4:4" }).toFile(large);
    const size = (await stat(large)).size;
    expect(size).toBeGreaterThan(4_500_000);
    expect(size).toBeLessThan(15 * 1024 * 1024);
    const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().includes("/admin/listings/"));
    await upload.getByLabel("Photograph").setInputFiles(large);
    await upload.getByLabel("Description").fill("A large photograph of the garden");
    await upload.getByRole("button", { name: "Upload photograph" }).click();
    expect(Number((await (await sent).allHeaders())["content-length"] ?? 0)).toBeLessThan(4_500_000);
    await expect(page.getByRole("img", { name: "A large photograph of the garden" })).toBeVisible();
    expect(await sql("select width, height from public.property_images where property_id = $1 and alt_text like 'A large%'", [Number(id)])).toEqual([{ width: 1800, height: 2400 }]);

    // Publishing needs a check, dates and the seller's consent; then it is public.
    await page.getByLabel("Published").check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Confirm the details are checked before publishing.")).toBeVisible();
    await page.getByLabel("I have checked these details against the listing agreement").check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("advertising dates");
    await page.getByLabel("Advertise from").fill("2026-01-01");
    await page.getByLabel("Advertise until").fill("2099-12-31");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Record the seller's consent to advertise");
    const consent = page.locator("form").filter({ has: page.getByRole("heading", { name: "Record a consent" }) });
    await consent.getByLabel("What it allows").selectOption("advertise_property");
    await consent.getByLabel("Given by").selectOption("seller");
    await consent.getByLabel("Starts").fill("2026-01-01");
    await consent.getByLabel("Where the signed document is kept").fill("Listing agreement 1");
    await consent.getByRole("button", { name: "Record consent" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Consent recorded." })).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Listing saved." })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Public on the website.")).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.goto("/properties/lakeside-bungalow-with-a-sunroom");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Lakeside bungalow with a sunroom");
    const photo = page.locator(`img[alt="Front of the bungalow from the street"]`).first();
    await expect(photo).toBeVisible();
    const source = await photo.getAttribute("src");
    expect(source).toMatch(/^\/listing-photos\/\d+\/[0-9a-f-]{36}\.webp$/);
    expect((await page.request.get(source!)).headers()["content-type"]).toBe("image/webp");
    await page.goto("/properties?q=sunroom");
    const card = page.locator(`img[alt="Front of the bungalow from the street"]`);
    await expect(card).toBeVisible();
    expect(await card.getAttribute("src")).toMatch(/-card\.webp$/);
    await expect.poll(() => card.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBe(960);

    // The seller withdraws: the listing leaves at once. With a new consent it can return.
    await page.goto(`/admin/listings/${id}`);
    await page.getByText("Withdraw", { exact: true }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("button", { name: "Withdraw this consent" }).click();
    await expect(page.getByText("The listing has left the website.")).toBeVisible();
    await expect(page.getByRole("cell", { name: /Withdrawn/ })).toBeVisible();
    expect((await page.request.get("/properties/lakeside-bungalow-with-a-sunroom")).status()).toBe(404);
    expect((await page.request.get(source!)).status()).toBe(404);
    await sql("insert into public.property_consents (property_id, kind, party, effective_at, document_reference) values ($1, 'advertise_property', 'seller', '2026-01-01', 'Listing agreement 2')", [Number(id)]);
    await sql("update public.properties set is_published = true, advertise_from = '2026-01-02T05:00:00Z', advertise_until = '2100-01-01T05:00:00Z' where id = $1", [Number(id)]);
    expect((await page.request.get("/properties/lakeside-bungalow-with-a-sunroom")).status()).toBe(200);

    // Sold: the listing and its photographs leave the public site at once.
    await page.goto(`/admin/listings/${id}`);
    await page.getByLabel("Status").selectOption("sold");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Listing saved." })).toBeVisible();
    expect((await page.request.get("/properties/lakeside-bungalow-with-a-sunroom")).status()).toBe(404);
    expect((await page.request.get(source!)).status()).toBe(404);
  });

  test("the owner can delete a listing; staff cannot see the option", async ({ page }) => {
    const [{ id } = { id: 0 }] = await sql<{ id: number }>("select id from public.properties where slug = 'lakeside-bungalow-with-a-sunroom'");
    await signInFully(page, accounts.staff);
    await page.goto(`/admin/listings/${id}`);
    await expect(page.getByText("Delete this listing")).toHaveCount(0);
    await page.context().clearCookies();
    await signInFully(page, accounts.owner);
    await page.goto(`/admin/listings/${id}`);
    await page.getByText("Delete this listing").click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(page.getByText("Listing deleted.")).toBeVisible();
    expect(await sql("select 1 from public.property_images")).toEqual([]);
  });
});

test.describe("leads, appointments and testimonials", () => {
  test.beforeAll(async () => {
    await sql(`insert into public.leads (lead_type, full_name, email, phone, source, message)
      values ('buyer', 'Priya Raman', 'priya@example.test', '905-555-0142', 'viewing_request', 'Can I see the Whitby home on Saturday?')`);
    await sql(`insert into public.appointment_requests (lead_id, kind, preferred_times) select id, 'viewing', 'Saturday morning' from public.leads where email = 'priya@example.test'`);
    await sql(`insert into public.consent_records (lead_id, purpose, wording_version, wording, method)
      select id, 'contact_request', 'v1', 'You may contact me about this request.', 'website_form' from public.leads where email = 'priya@example.test'`);
  });

  test("a lead is read, noted and moved along; confirming the viewing updates it", async ({ page }) => {
    await signInFully(page, accounts.staff);
    await expect(page.getByRole("link", { name: "1 new lead to contact" })).toBeVisible();
    await page.getByRole("link", { name: "1 new lead to contact" }).click();
    await page.getByRole("link", { name: "Priya Raman" }).click();
    await expect(page.getByText("Can I see the Whitby home on Saturday?")).toBeVisible();
    await expect(page.getByText("No consent for marketing emails.")).toBeVisible();

    await page.getByRole("textbox", { name: "Note" }).fill("Called. Prefers 10 am.");
    await page.getByLabel("Follow up on").fill("2026-01-05");
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Note added." })).toBeVisible();
    await page.reload();
    await expect(page.getByText(`${accounts.staff.name}, `)).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("complementary").getByLabel("Status").selectOption("contacted");
    await page.getByRole("complementary").getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Status changed to Contacted.")).toBeVisible();
    await expect(page.getByText("Delete this lead")).toHaveCount(0);

    await page.goto("/admin");
    await expect(page.getByRole("link", { name: "1 follow-up due" })).toBeVisible();
    await page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: /Appointments/ }).click();
    await page.getByLabel("Status").selectOption("confirmed");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Marked confirmed.")).toBeVisible();
    expect(await sql("select status from public.leads where email = 'priya@example.test'")).toEqual([{ status: "appointment_scheduled" }]);
  });

  test("a testimonial needs its consent recorded, then appears on the homepage", async ({ page }) => {
    await signInFully(page, accounts.staff);
    await page.goto("/admin/testimonials?edit=new");
    await page.getByLabel("Client name as approved").fill("Daniel K., Ajax");
    await page.getByLabel("Their words").fill("Patient, honest and quick to reply.");
    await page.getByLabel("Show on the website").check();
    await page.getByRole("button", { name: "Save testimonial" }).click();
    await expect(page.getByText("Record where the client's written consent is kept before publishing.")).toBeVisible();
    await page.getByLabel("Where the written consent is kept").fill("Signed form, Dec 2");
    await page.getByRole("button", { name: "Save testimonial" }).click();
    await expect(page.getByText("Testimonial saved.")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText("Patient, honest and quick to reply.")).toBeVisible();
  });

  test("the owner deletes a lead, with its notes", async ({ page }) => {
    await signInFully(page, accounts.owner);
    await page.goto("/admin/leads");
    await page.getByRole("link", { name: "Priya Raman" }).click();
    await page.getByText("Delete this lead").click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(page.getByText("Lead deleted, with its notes and conversation.")).toBeVisible();
    expect(await sql("select count(*)::int as n from public.lead_notes")).toEqual([{ n: 0 }]);
  });
});

test.describe("admins", () => {
  test("the owner invites a colleague, who joins; removing their access ends it at once", async ({ page, browser }) => {
    await signInFully(page, accounts.owner);
    await page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: "Admins" }).click();
    await expect(page).toHaveTitle(/Admins/);
    expect(await scan(page)).toEqual([]);
    await page.getByLabel("Email", { exact: true }).fill("Rosa.Lee@example.test");
    await page.getByLabel("Name colleagues will see").fill("Rosa Lee");
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText("Invitation sent to rosa.lee@example.test.")).toBeVisible();

    const invite = (await outbox()).find((mail) => mail.to === "rosa.lee@example.test" && mail.type === "invite")!;
    const rosa = await (await browser.newContext({ baseURL: "http://127.0.0.1:3102" })).newPage();
    await rosa.goto(`/admin/auth/confirm?token_hash=${invite.tokenHash}&type=invite`);
    await rosa.getByLabel("New password", { exact: true }).fill("rosa chooses a long passphrase");
    await rosa.getByLabel("Confirm the new password").fill("rosa chooses a long passphrase");
    await rosa.getByRole("button", { name: "Save password" }).click();
    await expect(rosa).toHaveURL(/\/admin\/security$/);
    await rosa.getByRole("button", { name: "Set up authenticator app" }).click();
    await rosa.getByText("Cannot scan? Enter a key instead").click();
    await rosa.getByLabel("6-digit code").fill(totp((await rosa.getByLabel("Set-up key").textContent())!.trim()));
    await rosa.getByRole("button", { name: "Finish set-up" }).click();
    await expect(rosa.getByRole("heading", { name: "Hello, Rosa Lee" })).toBeVisible();

    await page.reload();
    const row = page.getByRole("row", { name: /Rosa Lee/ });
    await row.getByLabel("Access").selectOption("removed");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByText("Access removed. Their sessions have ended.")).toBeVisible();
    await rosa.goto("/admin/leads");
    await expect(rosa).toHaveURL(/\/admin\/sign-in$/);
    await expect(rosa.getByRole("heading", { name: "No dashboard access" })).toBeVisible();

    // Staff cannot reach the owner's pages at all.
    await page.context().clearCookies();
    await signInFully(page, accounts.staff);
    expect((await page.goto("/admin/admins"))?.status()).toBe(404);
    expect((await page.goto("/admin/activity"))?.status()).toBe(404);
  });

  test("the activity log shows who changed what, without the contents", async ({ page }) => {
    await signInFully(page, accounts.owner);
    await page.goto("/admin/activity");
    await expect(page.getByRole("cell", { name: accounts.staff.name }).first()).toBeVisible();
    await expect(page.getByText("Changed lead").first()).toBeVisible();
    await expect(page.getByText("Called. Prefers 10 am.")).toHaveCount(0);
    expect(await scan(page)).toEqual([]);
  });

  test("a callback request from Ahmadi AI shows the contact preference, the AI's summary and the renter's needs", async ({ page }) => {
    const [{ id }] = await sql<{ id: number }>(`insert into public.leads (lead_type, full_name, email, phone, source, preferred_contact, callback_requested, ai_summary, timeline)
      values ('rental', 'Robin Callback', 'robin.callback@example.test', '905-555-0100', 'ai_assistant', 'whatsapp', true, 'Wants a 2-bedroom rental in Oshawa from March.', 'March') returning id`) as [{ id: number }];
    await sql(`insert into public.rental_requirements (lead_id, bedrooms_min, monthly_budget_max, move_in) values ($1, 2, 2400, 'March')`, [id]);
    await signInFully(page, accounts.staff);
    await page.goto("/admin/leads");
    const row = page.getByRole("row").filter({ hasText: "Robin Callback" });
    await expect(row.getByText("Callback requested")).toBeVisible();
    await row.getByRole("link", { name: "Robin Callback" }).click();
    await expect(page.getByText("Callback requested by whatsapp. The visitor was told this is a request for a call, not an appointment.")).toBeVisible();
    await expect(page.getByText("Wants a 2-bedroom rental in Oshawa from March.")).toBeVisible();
    for (const text of ["WhatsApp", "Monthly rent, up to", "$2,400", "Move-in"]) await expect(page.getByRole("main").getByText(text, { exact: true }).first()).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await sql("delete from public.leads where id = $1", [id]);
  });

  test("the dashboard works on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await signInFully(page, accounts.owner);
    await page.getByText("Menu").click();
    await page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: "Listings" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Listings" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(await scan(page)).toEqual([]);
  });
});
