import { identity } from "@/config/identity";

/**
 * Words the visitor agrees to, shared by the chat panel and the server so the saved record matches what was shown.
 * Changing a text needs a new version.
 */
export const contactConsent = {
  version: "chat-contact-2026-12-10.2",
  wording: `By pressing Confirm, I ask ${identity.brandFull} to contact me about this request by email, or by phone call, text message or WhatsApp if I gave a number. My details are used for this request only, as the privacy policy describes. This does not sign me up for any newsletter.`,
};

export const MESSAGE_MOST = 2000;

/**
 * How the visitor would like the agent to get in touch. Anything but email needs a phone number.
 * Kept here, not beside the form's checks, so the chat panel does not load the validation library in the browser.
 */
export const contactMethods = { email: "Email", phone: "Phone call", text: "Text message", whatsapp: "WhatsApp" } as const;
export type ContactMethod = keyof typeof contactMethods;

/** The opening shown by the website (not written by the AI), and the choices offered with it. */
export const welcome = {
  name: "Ahmadi AI",
  tagline: "Your Personal Property Advisor",
  greeting: "Welcome to Ahmadi Property! I'm your personal property advisor. How can I help you today?",
  options: [
    "I want to buy a property.",
    "I want to sell my property.",
    "I'm looking to rent.",
    "I want to schedule a property viewing.",
    "I have a real estate question.",
    "I want to speak with an agent.",
  ],
  /** The small invitation shown a few seconds after a visitor arrives. */
  teaser: "Hi! Looking to buy, sell or rent? Chat with Ahmadi AI.",
} as const;
