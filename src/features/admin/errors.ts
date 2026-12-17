/** A problem the admin can act on. Its message is safe to show; database details stay in the server log. */
export class AdminError extends Error {}

const constraintMessages: Record<string, string> = {
  published_needs_consent: "A testimonial needs its consent reference before it is published.",
  advertising_dates_in_order: "The advertising end date must be after the start date.",
  demo_drawing_only_for_demo: "Only demonstration listings use a drawing.",
  properties_slug_check: "The web address may use only lower-case letters, numbers and hyphens.",
};

/** Turns a database error into a message for the admin. Only messages written for admins are passed through. */
export function adminMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? "";
  if (error.code === "P0001" || error.code === "P0002") return message.endsWith(".") ? message : `${message}.`;
  if (error.code === "42501") return message.startsWith("Only ") ? `${message}.` : "You do not have permission to do that.";
  if (error.code === "23505" && message.includes("listing_reference_once")) return "Another listing already has that listing number. Open that listing instead, or check the number.";
  if (error.code === "23505") return message.includes("slug") ? "Another listing already uses that web address. Choose a different one." : "That already exists.";
  if (error.code === "23514") {
    const name = /constraint "([^"]+)"/.exec(message)?.[1] ?? "";
    return constraintMessages[name] ?? "One of the values is outside what is allowed. Check the form and try again.";
  }
  if (error.code === "23503") return "That refers to something that no longer exists. Reload the page and try again.";
  return "The change could not be saved. Please try again.";
}
