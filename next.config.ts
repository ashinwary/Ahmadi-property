import type { NextConfig } from "next";
import { checkLaunchReadiness } from "./src/config/launch-check";
import { indexable } from "./src/config/site";
import { securityHeaders } from "./src/lib/security-headers";

// The production build stops here while anything that must be real before launch is still a placeholder.
checkLaunchReadiness();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Two other projects live beside this one, so state the root explicitly.
  turbopack: { root: import.meta.dirname },
  // Vercel refuses requests over 4.5 MB, so the same limit applies here and tests meet it too. The dashboard makes
  // larger listing photographs smaller before sending them (src/components/admin/shrink-photo.ts).
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  headers: async () => [{ source: "/:path*", headers: securityHeaders(indexable) }],
};

export default nextConfig;
