import { afterEach, describe, expect, test, vi } from "vitest";

async function stageWith(vercelEnv: string | undefined) {
  vi.resetModules();
  vi.stubEnv("VERCEL_ENV", vercelEnv);
  return import("@/config/stage");
}

describe("what each kind of deployment shows", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  test("the owner's own computer: owner notes and demonstration homes", async () => {
    const stage = await stageWith(undefined);
    expect(stage).toMatchObject({ isPublicSite: false, isClientPreview: false, showOwnerNotes: true });
  });

  test("a preview shared with clients: demonstration homes and a preview notice, but no owner notes", async () => {
    const stage = await stageWith("preview");
    expect(stage).toMatchObject({ isPublicSite: false, isClientPreview: true, showOwnerNotes: false });
  });

  test("the public site: neither owner notes nor demonstration homes", async () => {
    const stage = await stageWith("production");
    expect(stage).toMatchObject({ isPublicSite: true, isClientPreview: false, showOwnerNotes: false });
  });
});
