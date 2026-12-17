import { z } from "zod";
import { contactMethods, type ContactMethod } from "./wording";

export { contactMethods, type ContactMethod };

/** The confirmation form. The AI never sees what the visitor types here. */
export const confirmationForm = z.strictObject({
  fullName: z.string().trim().min(1, "Enter your name").max(120, "Use 120 characters or fewer"),
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer").pipe(z.email("Enter an email address like name@example.com")),
  phone: z.string().trim().max(30, "Use 30 characters or fewer").regex(/^[0-9+().\-\s]*$/, "Use digits, spaces and + ( ) - only"),
  preferredContact: z.enum(Object.keys(contactMethods) as [ContactMethod, ...ContactMethod[]]).optional().default("email"),
  message: z.string().trim().max(4000, "Use 4,000 characters or fewer"),
  preferredTimes: z.string().trim().max(300, "Use 300 characters or fewer"),
  /** The separate, unticked newsletter box. Not part of the lead. */
  marketing: z.boolean().optional().default(false),
}).superRefine((form, context) => {
  if (form.preferredContact !== "email" && form.phone.replace(/\D/g, "").length < 7) {
    context.addIssue({ code: "custom", path: ["phone"], message: `Enter a phone number for ${contactMethods[form.preferredContact].toLowerCase()}, or choose email` });
  }
});
export type ConfirmationForm = z.infer<typeof confirmationForm>;
