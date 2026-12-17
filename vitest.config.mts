import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname.replaceAll("%20", " "),
      // Next.js enforces this on the server. Tests run outside Next.js, so it is replaced with an empty module.
      "server-only": new URL("./tests/server-only-stand-in.ts", import.meta.url).pathname.replaceAll("%20", " "),
    },
  },
  test: { include: ["tests/unit/**/*.test.ts", "tests/database/**/*.test.ts"], testTimeout: 30000, hookTimeout: 60000 },
});
