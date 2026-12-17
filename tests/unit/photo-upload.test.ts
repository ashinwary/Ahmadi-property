import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { AdminError } from "@/features/admin/errors";
import { preparePhoto } from "@/features/admin/photos";

// Phase 14: files that pretend to be photographs. The type and name a browser sends are ignored; the bytes decide.

const file = (bytes: Buffer | string, name = "photo.jpg", type = "image/jpeg") => new File([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], name, { type });
const refusal = (promise: Promise<unknown>) => promise.then(() => "accepted", (error) => (error instanceof AdminError ? error.message : `crash: ${error}`));
const picture = (format: "jpeg" | "png" | "webp" | "gif" | "tiff", width = 1600, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background: "#8fa3b5" } }).toFormat(format).toBuffer();

describe("listing photographs", () => {
  test("a text file named photo.jpg is refused", async () => {
    expect(await refusal(preparePhoto(file("<?php echo 'hello'; ?>")))).toMatch(/not a photograph this dashboard can read/);
  });

  test("an SVG drawing with a script inside is refused, even when it says it is a JPEG", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><script>alert(1)</script><rect width="1600" height="1200"/></svg>`;
    expect(await refusal(preparePhoto(file(svg)))).toMatch(/Use a JPEG, PNG or WebP photograph|not a photograph/);
  });

  test("GIF and TIFF images are refused", async () => {
    expect(await refusal(preparePhoto(file(await picture("gif"), "photo.gif", "image/gif")))).toMatch(/JPEG, PNG or WebP/);
    expect(await refusal(preparePhoto(file(await picture("tiff"), "photo.jpg")))).toMatch(/JPEG, PNG or WebP/);
  });

  test("a truncated JPEG is refused without crashing", async () => {
    const whole = await picture("jpeg");
    expect(await refusal(preparePhoto(file(whole.subarray(0, 200))))).not.toMatch(/^crash|^accepted/);
  });

  test("files over 15 MB are refused before they are read, and empty files too", async () => {
    expect(await refusal(preparePhoto(file(Buffer.alloc(15 * 1024 * 1024 + 1))))).toMatch(/larger than 15 MB/);
    expect(await refusal(preparePhoto(file(Buffer.alloc(0))))).toMatch(/Choose a photograph/);
  });

  test("small images are refused: listings need 1200 pixels on the longer side", async () => {
    expect(await refusal(preparePhoto(file(await picture("jpeg", 800, 600))))).toMatch(/too small/);
  });

  test("a real photograph in a file with the wrong name and type is accepted, and stored as WebP", async () => {
    const photo = await preparePhoto(file(await picture("png"), "scan.pdf", "application/pdf"));
    expect((await sharp(photo.full).metadata()).format).toBe("webp");
    expect((await sharp(photo.card).metadata()).format).toBe("webp");
  });

  test("location, camera and date details are removed", async () => {
    const withGps = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#8fa3b5" } })
      .withExif({ IFD0: { Make: "Phone", DateTime: "2026:12:09 10:00:00" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 53/1 0/1" } })
      .jpeg().toBuffer();
    expect((await sharp(withGps).metadata()).exif).toBeDefined();
    const photo = await preparePhoto(file(withGps));
    for (const copy of [photo.full, photo.card]) expect((await sharp(copy).metadata()).exif).toBeUndefined();
  });
});
