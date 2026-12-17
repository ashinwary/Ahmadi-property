import type { Metadata } from "next";
import { Hanken_Grotesk, Ibarra_Real_Nova } from "next/font/google";
import { connection } from "next/server";
import { identity } from "@/config/identity";
import { indexable, siteUrl } from "@/config/site";
import "./globals.css";

// next/font downloads these at build time and serves them from our own site.
const heading = Ibarra_Real_Nova({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const text = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  title: { default: identity.brandFull, template: `%s | ${identity.brandFull}` },
  metadataBase: new URL(siteUrl),
  applicationName: identity.brandFull,
  openGraph: { siteName: identity.brandFull, locale: "en_CA", type: "website" },
  // Only the production site, at its real address, may be indexed. Pages can narrow this further.
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page is rendered per visit, so Next.js can put this visit's one-time script code (see proxy.ts) on its scripts.
  await connection();
  return (
    <html lang="en-CA" className={`${heading.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
