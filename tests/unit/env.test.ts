import { describe, expect, test } from "vitest";
import { publicDatabaseEnv, secretDatabaseEnv } from "@/lib/env";

const url = "https://abcdefgh.supabase.co";
const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;

describe("connection settings", () => {
  test("no settings means no database, and the site uses demonstration homes before launch", () => {
    expect(publicDatabaseEnv({})).toBeNull();
  });
  test("a publishable key is accepted, old or new style", () => {
    expect(publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: url + "/", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc123" })).toEqual({ url, key: "sb_publishable_abc123" });
    expect(publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: jwt("anon") })?.url).toBe(url);
  });
  test("a secret key in the public setting is refused, because browsers can read it", () => {
    for (const key of ["sb_secret_abc123", jwt("service_role")]) {
      expect(() => publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key })).toThrow(/secret key/);
    }
  });
  test("half a configuration, an insecure address or the wrong kind of key is refused", () => {
    expect(() => publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: url })).toThrow(/both/);
    expect(() => publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://example.com", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" })).toThrow(/https/);
    expect(() => publicDatabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "hello" })).toThrow(/not a publishable key/);
    const pub = { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" };
    expect(() => secretDatabaseEnv(pub)).toThrow(/not configured/);
    expect(() => secretDatabaseEnv({ ...pub, SUPABASE_SECRET_KEY: "sb_publishable_x" })).toThrow(/not a secret key/);
    expect(secretDatabaseEnv({ ...pub, SUPABASE_SECRET_KEY: "sb_secret_y" }).key).toBe("sb_secret_y");
  });
});
