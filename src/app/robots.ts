import type { MetadataRoute } from "next";
import { indexable, siteUrl } from "@/config/site";

/** Production only: everything public, minus the dashboard, the server's own addresses and private pages. */
export default function robots(): MetadataRoute.Robots {
  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/design-system", "/newsletter/", "/saved", "/listing-photos/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
