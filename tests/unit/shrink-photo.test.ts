import { describe, expect, test } from "vitest";
import { fitWithin, LARGEST_ORIGINAL, MOST_BYTES, shrinkPhoto } from "@/components/admin/shrink-photo";

// Drawing needs a browser: tests/browser/admin/dashboard.spec.ts uploads a large photograph in three of them.
describe("making photographs small enough to send", () => {
  test("keeps the shape, limits the longer side, and never enlarges", () => {
    expect(fitWithin(8000, 6000)).toEqual({ width: 2400, height: 1800 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1800, height: 2400 });
    expect(fitWithin(1600, 1200)).toEqual({ width: 1600, height: 1200 });
  });
  test("a small file is sent untouched; one over 15 MB is refused with advice", async () => {
    const small = new File([new Uint8Array(MOST_BYTES)], "a.jpg");
    expect(await shrinkPhoto(small)).toEqual({ file: small });
    expect(await shrinkPhoto(new File([new Uint8Array(LARGEST_ORIGINAL + 1)], "a.jpg"))).toMatchObject({ error: expect.stringContaining("15 MB") });
  });
  test("a file no browser can read is explained, not sent", async () => {
    expect(await shrinkPhoto(new File([new Uint8Array(MOST_BYTES + 1)], "a.jpg"))).toMatchObject({ error: expect.stringContaining("under 4 MB") });
  });
});
