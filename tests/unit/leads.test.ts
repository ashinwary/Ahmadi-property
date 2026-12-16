import { describe, expect, test } from "vitest";
import { confirmationEmail, hashCode, isCode } from "@/features/consent/newsletter";
import { contactForm, fieldErrors, newsletterForm } from "@/features/leads/forms";
import { leadAlert } from "@/features/notifications/alerts";
import { emailSettings } from "@/features/notifications/email";
import { hashSecret, visitorFingerprint } from "@/lib/visitor";

const filled = { fullName: "Pat Example", email: " Pat@Example.TEST ", phone: "", topic: "general", message: "Hello" };

describe("the contact form's checks", () => {
  test("accepts a short message, tidies the email, and leaves the newsletter unticked unless ticked", () => {
    const parsed = contactForm.parse(filled);
    expect(parsed).toMatchObject({ email: "pat@example.test", marketing: false, homeSlug: "" });
    expect(contactForm.parse({ ...filled, marketing: "on" }).marketing).toBe(true);
  });

  test("names the field that needs attention", () => {
    const result = contactForm.safeParse({ ...filled, fullName: " ", email: "nope", phone: "call me", message: "" });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!.issues)).toMatchObject({
      fullName: "Enter your name", email: "Enter an email address like name@example.com", phone: "Use digits, spaces and + ( ) - only", message: "Write a short message",
    });
  });

  test("a viewing needs a home but not a message, and topics outside the list are refused", () => {
    expect(contactForm.safeParse({ ...filled, topic: "viewing", message: "", homeSlug: "demo-2" }).success).toBe(true);
    expect(fieldErrors(contactForm.safeParse({ ...filled, topic: "viewing" }).error!.issues)).toHaveProperty("topic");
    expect(contactForm.safeParse({ ...filled, topic: "__proto__" }).success).toBe(false);
    expect(contactForm.safeParse({ ...filled, homeSlug: "../x" }).success).toBe(false);
    expect(contactForm.safeParse({ ...filled, message: "x".repeat(4001) }).success).toBe(false);
  });

  test("the newsletter needs the box ticked", () => {
    expect(newsletterForm.safeParse({ email: "r@example.test" }).success).toBe(false);
    expect(newsletterForm.safeParse({ email: "r@example.test", consent: "on" }).success).toBe(true);
  });
});

describe("email settings", () => {
  const env = { RESEND_API_KEY: "key", EMAIL_FROM: "Site <a@example.test>", LEAD_NOTIFICATION_EMAIL: "agent@example.test", SITE_URL: "https://example.test/" };
  test("nothing is sent until every setting is present", () => {
    expect(emailSettings({ ...env, RESEND_API_KEY: "" })).toBeNull();
    expect(emailSettings({ ...env, LEAD_NOTIFICATION_EMAIL: undefined })).toBeNull();
    expect(emailSettings(env)).toMatchObject({ baseUrl: "https://api.resend.com", siteUrl: "https://example.test" });
  });
  test("a local stand-in address is accepted only on this computer and never in production", () => {
    expect(emailSettings({ ...env, RESEND_BASE_URL: "http://127.0.0.1:54397" })?.baseUrl).toBe("http://127.0.0.1:54397");
    expect(emailSettings({ ...env, RESEND_BASE_URL: "https://elsewhere.example" })).toBeNull();
    expect(emailSettings({ ...env, RESEND_BASE_URL: "http://127.0.0.1:54397", VERCEL_ENV: "production" })).toBeNull();
  });
});

describe("what the emails say", () => {
  test("the agent's alert links to the dashboard and carries no contact details", () => {
    const alert = leadAlert({ siteUrl: "https://example.test" }, { id: 7, fullName: "Pat Example", leadType: "buyer", source: "viewing_request", home: "Townhouse", viewing: true });
    expect(alert.subject).toBe("New viewing request from the website");
    expect(alert.text).toContain("https://example.test/admin/leads/7");
    expect(alert.text).toContain("about Townhouse");
    expect(alert.text).not.toMatch(/@/);
  });

  test("the confirmation email says how to confirm, how to unsubscribe and who is sending", () => {
    const email = confirmationEmail({ siteUrl: "https://example.test" }, "C".repeat(43), "U".repeat(43));
    expect(email.text).toContain(`https://example.test/newsletter/confirm?code=${"C".repeat(43)}`);
    expect(email.text).toContain(`https://example.test/newsletter/unsubscribe?code=${"U".repeat(43)}`);
    expect(email.text).toContain("Nothing more will be sent unless you confirm");
    expect(email.text).toContain("Ahmadi Property Real Estate");
  });

  test("link codes are checked before use, and only their hashes are stored", () => {
    expect(isCode("a".repeat(43))).toBe(true);
    expect(isCode("a".repeat(42))).toBe(false);
    expect(isCode("a'; drop table x;--".padEnd(43, "a"))).toBe(false);
    expect(hashCode("abc")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("visitor fingerprints", () => {
  test("are one-way, depend on the secret, and need a long secret", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" });
    const one = visitorFingerprint(headers, "s".repeat(32), "forms");
    expect(one).toMatch(/^[0-9a-f]{64}$/);
    expect(one).not.toContain("203");
    expect(visitorFingerprint(headers, "t".repeat(32), "forms")).not.toBe(one);
    expect(hashSecret({ HASH_SECRET: "short" })).toBeNull();
  });
});
