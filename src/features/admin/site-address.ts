import "server-only";
import { headers } from "next/headers";

/** The website's own address, for links in login emails. Set SITE_URL on the live site. */
export async function siteAddress() {
  const configured = process.env.SITE_URL?.trim();
  if (configured) return new URL(configured).origin;
  const list = await headers();
  const host = list.get("host") ?? "127.0.0.1:3000";
  return `${host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https"}://${host}`;
}
