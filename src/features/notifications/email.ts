import "server-only";

/**
 * Email through Resend's sending interface, called directly (no extra package). Settings come from environment
 * variables; without them nothing is sent, and the agent's alerts wait in the queue until they are set.
 */
export type EmailSettings = { apiKey: string; from: string; leadAlertsTo: string; siteUrl: string; baseUrl: string };

export function emailSettings(env: Record<string, string | undefined> = process.env): EmailSettings | null {
  const apiKey = env.RESEND_API_KEY?.trim(), from = env.EMAIL_FROM?.trim(), leadAlertsTo = env.LEAD_NOTIFICATION_EMAIL?.trim();
  const siteUrl = env.SITE_URL?.trim().replace(/\/$/, "");
  if (!apiKey || !from || !leadAlertsTo || !siteUrl) return null;
  // Only for tests on this computer, which point email at a local stand-in instead of Resend.
  const local = env.RESEND_BASE_URL?.trim();
  if (local && (env.VERCEL_ENV === "production" || !/^http:\/\/127\.0\.0\.1:\d+$/.test(local))) return null;
  return { apiKey, from, leadAlertsTo, siteUrl, baseUrl: local || "https://api.resend.com" };
}

export type Email = { to: string; subject: string; text: string; headers?: Record<string, string>; idempotencyKey?: string };

export class EmailError extends Error {
  constructor(readonly status: number) { super(`Email provider answered ${status}`); }
}

/** Sends one plain-text email. Throws EmailError on refusal; the caller decides whether to retry. */
export async function sendEmail(settings: EmailSettings, email: Email) {
  const response = await fetch(`${settings.baseUrl}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json",
      ...(email.idempotencyKey ? { "Idempotency-Key": email.idempotencyKey } : {}),
    },
    body: JSON.stringify({ from: settings.from, to: [email.to], subject: email.subject, text: email.text, ...(email.headers ? { headers: email.headers } : {}) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new EmailError(response.status);
}
