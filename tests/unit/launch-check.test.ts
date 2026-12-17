import { describe, expect, test } from "vitest";
import { launchProblems } from "@/config/launch-check";

const ready = {
  SITE_URL: "https://example.ca",
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc", SUPABASE_SECRET_KEY: "sb_secret_SHOULD-NOT-APPEAR",
  HASH_SECRET: "h".repeat(40), CRON_SECRET: "c".repeat(40),
  RESEND_API_KEY: "re_SHOULD-NOT-APPEAR", EMAIL_FROM: "Site <website@example.ca>", LEAD_NOTIFICATION_EMAIL: "agent@example.ca",
};
const backend = (env: Record<string, string | undefined>) => launchProblems(env).filter((problem) => /SUPABASE|_SECRET|email|database/i.test(problem) && !problem.startsWith("identity"));

describe("the launch check covers the backend", () => {
  test("nothing is reported when everything is set; Ahmadi AI is optional", () => {
    expect(backend(ready)).toEqual([]);
  });
  test("each missing setting is named", () => {
    expect(backend({ SITE_URL: "https://example.ca" })).toHaveLength(6); // database, two secrets, three email settings
    for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "HASH_SECRET", "CRON_SECRET", "RESEND_API_KEY", "EMAIL_FROM", "LEAD_NOTIFICATION_EMAIL"]) {
      expect(backend({ ...ready, [name]: "" }).join(" "), name).toContain(name);
    }
  });
  test("weak or reused secrets and a database on this computer are refused", () => {
    expect(backend({ ...ready, HASH_SECRET: "short" }).join(" ")).toContain("HASH_SECRET must be at least 32");
    expect(backend({ ...ready, CRON_SECRET: ready.HASH_SECRET }).join(" ")).toContain("must be different");
    expect(backend({ ...ready, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54399" }).join(" ")).toContain("https");
  });
  test("a secret key in the public setting is refused, and no value is ever printed", () => {
    const problems = launchProblems({ ...ready, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ready.SUPABASE_SECRET_KEY, HASH_SECRET: "tiny-value" }).join(" ");
    expect(problems).toContain("secret key");
    expect(problems).not.toMatch(/SHOULD-NOT-APPEAR|tiny-value/);
  });
});
