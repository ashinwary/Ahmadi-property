import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { identity } from "@/config/identity";
import { marketingConsent } from "@/features/leads/wording";
import { emailSettings, sendEmail, type EmailSettings } from "@/features/notifications/email";
import { secretDatabase } from "@/lib/supabase/secret";

const code = () => randomBytes(32).toString("base64url");
export const hashCode = (value: string) => createHash("sha256").update(value).digest("hex");
export const isCode = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

/** Who is sending, as Canada's anti-spam law requires in every commercial email. */
export const senderIdentification = () => [
  `${identity.brandFull}`,
  `${identity.agentName}, ${identity.agentTitle}, ${identity.brokerageName}`,
  `${identity.address}`,
  `${identity.phone}  ${identity.email}`,
].join("\n");

export function confirmationEmail(settings: Pick<EmailSettings, "siteUrl">, confirm: string, unsubscribe: string) {
  return {
    subject: `Please confirm your ${identity.brand} newsletter subscription`,
    text: [
      `You asked to receive the ${identity.brandFull} newsletter at this address.`,
      "",
      `Confirm here (the link works for 7 days): ${settings.siteUrl}/newsletter/confirm?code=${confirm}`,
      "",
      "If you did not ask for it, ignore this email. Nothing more will be sent unless you confirm.",
      "",
      `Unsubscribe: ${settings.siteUrl}/newsletter/unsubscribe?code=${unsubscribe}`,
      "",
      senderIdentification(),
    ].join("\n"),
    unsubscribeUrl: `${settings.siteUrl}/newsletter/unsubscribe?code=${unsubscribe}`,
  };
}

export type SubscribeOutcome = "check_email" | "unavailable" | "too_many_requests" | "failed";

/**
 * Double opt-in: records consent with its wording and new link codes, then emails the confirmation link. Only the
 * codes' hashes are stored. Visitors get the same answer whether or not the address was already subscribed.
 */
export async function subscribe(email: string, visitorHash: string, method: "website_form" | "contact_form" | "ai_chat_confirmation"): Promise<SubscribeOutcome> {
  const settings = emailSettings();
  if (!settings) return "unavailable";
  const confirm = code(), unsubscribe = code();
  const { data, error } = await secretDatabase().rpc("newsletter_subscribe", {
    visitor_hash: visitorHash, email, consent: marketingConsent, method, confirm_hash: hashCode(confirm), unsubscribe_hash: hashCode(unsubscribe),
  });
  if (error) {
    if (/too_many_requests/.test(error.message)) return "too_many_requests";
    console.error(`Newsletter database error: ${error.code ?? "unknown"}`);
    return "failed";
  }
  if (data !== "confirm") return "check_email";
  const message = confirmationEmail(settings, confirm, unsubscribe);
  try {
    await sendEmail(settings, { to: email, subject: message.subject, text: message.text, headers: { "List-Unsubscribe": `<${message.unsubscribeUrl}>` } });
    return "check_email";
  } catch {
    console.error("Newsletter confirmation email not sent");
    return "failed";
  }
}

export async function confirmSubscription(confirm: string) {
  const { data, error } = await secretDatabase().rpc("newsletter_confirm", { confirm_hash: hashCode(confirm) });
  if (error) throw new Error(`Newsletter database error: ${error.code ?? "unknown"}`);
  return data === true;
}

export async function unsubscribeAddress(unsubscribe: string) {
  const { data, error } = await secretDatabase().rpc("newsletter_unsubscribe", { unsubscribe_hash: hashCode(unsubscribe) });
  if (error) throw new Error(`Newsletter database error: ${error.code ?? "unknown"}`);
  return data === true;
}
