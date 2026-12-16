import { isPublicSite } from "./stage";

/** The site's own address, without a trailing slash. Placeholder until the domain is chosen. */
export const siteUrl = (process.env.SITE_URL?.trim() || "http://localhost:3000").replace(/\/$/, "");

/**
 * Search engines may index the site only on the production deployment with its real address. Previews, local
 * copies and tests are never indexed.
 */
export const indexable = isPublicSite && siteUrl.startsWith("https://");
