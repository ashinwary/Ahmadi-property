import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Phase 14. A server action can be called by anyone who knows its ID, without opening its page, so each one must
// check who is asking itself. This reads every "use server" file and checks the gate at the top of every exported
// action. A new action that is not listed below fails the first test until its gate is decided and listed.
// The database's own rules (tests/database/access-rules.test.ts) stay the second line of defence.

const root = join(__dirname, "../../src");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : /\.tsx?$/.test(name) ? [join(dir, name)] : []));

/** Each exported action's body, up to the next exported function. */
const actions = new Map<string, string>();
for (const file of files(root)) {
  const source = readFileSync(file, "utf8");
  if (!/^\s*["']use server["']/.test(source)) continue;
  const parts = source.split(/^export async function /m).slice(1);
  for (const part of parts) actions.set(part.slice(0, part.indexOf("(")), part);
}
const lines = (name: string) => (actions.get(name) ?? "").split("\n").slice(1).map((line) => line.trim()).filter((line) => line && !line.startsWith("//"));

const admin = ["saveListing", "addConsent", "withdrawConsent", "uploadPhoto", "describePhoto", "changePhoto", "setLeadStatus", "addNote", "setAppointmentStatus", "saveTestimonial"];
const ownerOnly = ["deleteListing", "deleteLead", "deleteTestimonial", "inviteAdmin", "updateAdmin"];
const signedInStages = { startAuthenticatorSetup: "setup-mfa", finishAuthenticatorSetup: "setup-mfa", verifyAuthenticator: "verify-mfa" };
const loginForms = { signIn: "sign_in", requestPasswordReset: "reset" };
const publicForms = ["sendContact", "sendConsultation", "joinNewsletter"];
const emailLinks = ["confirmNewsletter", "leaveNewsletter"];
const other = ["signOut", "setPassword"];

test("every server action is listed here with its gate", () => {
  expect([...actions.keys()].sort()).toEqual(
    [...admin, ...ownerOnly, ...Object.keys(signedInStages), ...Object.keys(loginForms), ...publicForms, ...emailLinks, ...other].sort(),
  );
});

describe("dashboard actions", () => {
  test.each(admin)("%s: the first thing it does is require a signed-in admin with a second factor", (name) => {
    expect(lines(name)[0]).toMatch(/^const \{[^}]+\} = await requireAdmin\(\);$/);
  });

  test.each(ownerOnly)("%s: the first thing it does is require the owner", (name) => {
    expect(lines(name)[0]).toMatch(/= await requireAdmin\(\{ owner: true \}\);$/);
  });

  test.each(Object.entries(signedInStages))("%s: only at its own step of signing in (%s)", (name, stage) => {
    expect(lines(name).slice(0, 2)).toEqual(["const session = await adminSession();", `if (session.stage !== "${stage}") redirect("/admin");`]);
  });

  test("code checks are counted against the sign-in limits before Supabase is asked", () => {
    for (const name of ["finishAuthenticatorSetup", "verifyAuthenticator"]) {
      const body = actions.get(name)!;
      expect(body.indexOf('allowAttempt("code"')).toBeGreaterThan(-1);
      expect(body.indexOf('allowAttempt("code"')).toBeLessThan(body.indexOf("challengeAndVerify"));
    }
  });

  test.each(Object.entries(loginForms))("%s: counted against the %s limit before Supabase is asked", (name, action) => {
    const body = actions.get(name)!;
    expect(body.indexOf(`allowAttempt("${action}"`)).toBeGreaterThan(-1);
    expect(body.indexOf(`allowAttempt("${action}"`)).toBeLessThan(body.search(/client\.auth\.(signInWithPassword|resetPasswordForEmail)/));
  });

  test("a new password needs a login, and the second factor when one is linked", () => {
    const body = actions.get("setPassword")!;
    expect(body).toMatch(/if \(!client \|\| !claims\) redirect\("\/admin\/sign-in"\);/);
    expect(body.indexOf('claims.aal !== "aal2"')).toBeLessThan(body.indexOf("updateUser"));
  });
});

describe("public actions", () => {
  test.each(publicForms)("%s: drops automated senders, then checks every field before the database is reached", (name) => {
    const body = actions.get(name)!;
    const trap = body.indexOf('data.get("website")'), check = body.indexOf(".safeParse(values)"), database = body.search(/secretDatabase\(\)|subscribe\(/);
    expect(trap).toBeGreaterThan(-1);
    expect(trap).toBeLessThan(check);
    expect(check).toBeLessThan(database);
  });

  test.each(emailLinks)("%s: refuses anything that is not a link code before the database is reached", (name) => {
    expect(lines(name)[1]).toBe('if (!isCode(code) || !connection()) return { status: "invalid" };');
  });
});
