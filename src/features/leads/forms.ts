import { z } from "zod";

import { consultationTopics, topics, type ConsultationTopic, type Topic } from "./topics";

export { consultationTopics, topics, type ConsultationTopic, type Topic };
export const topicChoices = Object.keys(topics) as [Topic, ...Topic[]];

const ticked = z.preprocess((value) => value === "on" || value === "true" || value === true, z.boolean());
const optional = (most: number, label: string) => z.string().trim().max(most, `Use ${most.toLocaleString("en-CA")} characters or fewer`).optional().default("").describe(label);

export const contactForm = z.object({
  fullName: z.string().trim().min(1, "Enter your name").max(120, "Use 120 characters or fewer"),
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer").pipe(z.email("Enter an email address like name@example.com")),
  phone: optional(30, "phone").pipe(z.string().regex(/^[0-9+().\-\s]*$/, "Use digits, spaces and + ( ) - only")),
  topic: z.enum(topicChoices, "Choose what it is about"),
  homeSlug: optional(80, "home").pipe(z.string().regex(/^[a-z0-9-]*$/, "Choose the home again")),
  preferredTimes: optional(300, "times"),
  message: optional(4000, "message"),
  marketing: ticked,
}).superRefine((form, context) => {
  if (form.topic !== "viewing" && !form.message) context.addIssue({ code: "custom", path: ["message"], message: "Write a short message" });
  if ((form.topic === "viewing" || form.topic === "property") && !form.homeSlug) context.addIssue({ code: "custom", path: ["topic"], message: "Choose a home from its page first" });
});
export type ContactForm = z.infer<typeof contactForm>;

export const newsletterForm = z.object({
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer").pipe(z.email("Enter an email address like name@example.com")),
  consent: ticked.refine((value) => value, "Tick the box to agree to receive the newsletter"),
});

/** The first message for each field, for showing beside it. */
export const fieldErrors = (issues: z.core.$ZodIssue[]) =>
  Object.fromEntries([...issues].reverse().map((issue) => [String(issue.path[0] ?? "form"), issue.message]));

export const consultationForm = z.object({
  fullName: z.string().trim().min(1, "Enter your name").max(120, "Use 120 characters or fewer"),
  email: z.string().trim().toLowerCase().max(254, "Use 254 characters or fewer").pipe(z.email("Enter an email address like name@example.com")),
  phone: optional(30, "phone").pipe(z.string().regex(/^[0-9+().\-\s]*$/, "Use digits, spaces and + ( ) - only")),
  about: z.enum(Object.keys(consultationTopics) as [ConsultationTopic, ...ConsultationTopic[]], "Choose what the consultation is about"),
  preferredTimes: z.string().trim().min(1, "Say which days and times suit you").max(300, "Use 300 characters or fewer"),
  message: optional(4000, "message"),
  marketing: ticked,
});
