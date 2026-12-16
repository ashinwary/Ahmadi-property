import { identity } from "@/config/identity";

/**
 * Words visitors agree to, shared by the forms and the server so each saved record matches what was shown.
 * Changing a text needs a new version.
 */
export const contactFormConsent = {
  version: "contact-form-2026-12-11",
  wording: `By sending this, I ask ${identity.brandFull} to reply to me about it by email, or by phone if I gave a number. My details are used for this request only, as the privacy policy describes.`,
};

export const marketingConsent = {
  version: "newsletter-2026-12-11",
  wording: `Send me the ${identity.brandFull} newsletter by email. I can unsubscribe at any time.`,
};
