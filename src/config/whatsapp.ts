import { identity, isPlaceholder } from "./identity";

/**
 * The agent's WhatsApp number. The owner confirmed on 2026-12-10 that 416-471-0680 is on WhatsApp.
 * These are plain "click to chat" links: the visitor starts the conversation in their own WhatsApp,
 * so nothing is sent automatically and no WhatsApp account or key is needed on the website's side.
 */
export const whatsappNumber = identity.phone;

/** wa.me wants the full international number, digits only (Canada is 1). */
const digits = () => {
  const local = whatsappNumber.replace(/\D/g, "");
  return local.length === 10 ? `1${local}` : local;
};

/** A link that opens a WhatsApp chat with the agent, with an optional first message the visitor can edit or delete. */
export function whatsappLink(text?: string) {
  if (isPlaceholder(whatsappNumber)) return null;
  return `https://wa.me/${digits()}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
