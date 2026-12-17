/**
 * Makes a large photograph small enough to send. Vercel refuses requests over 4.5 MB, and phone photographs are often
 * larger. The server still checks every upload, resizes it to at most 2400 pixels and removes its details, so a copy
 * this size loses nothing the website would have kept.
 */

/** Below Vercel's limit, with room for the description and the form's own wrapping. */
export const MOST_BYTES = 4_000_000;
/** The largest photograph accepted, before it is made smaller. */
export const LARGEST_ORIGINAL = 15 * 1024 * 1024;
const LONGEST_SIDE = 2400; // the same as src/features/admin/photos.ts

/** The size to draw at: the same shape, no side longer than the limit, and never enlarged. */
export function fitWithin(width: number, height: number, longest = LONGEST_SIDE) {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const unreadable = "This photograph could not be made smaller. Export a copy under 4 MB as a JPEG and try again.";

/** Returns the same file when it is already small enough, a smaller JPEG copy, or a message for the admin. */
export async function shrinkPhoto(file: File): Promise<{ file: File } | { error: string }> {
  if (file.size <= MOST_BYTES) return { file };
  if (file.size > LARGEST_ORIGINAL) return { error: "That photograph is larger than 15 MB. Export a smaller copy and try again." };
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return { error: unreadable };
    context.fillStyle = "#fff"; // a transparent PNG would otherwise turn black
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, width, height);
    picture.close();
    for (const quality of [0.92, 0.85, 0.75]) {
      const copy = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (copy && copy.size <= MOST_BYTES) return { file: new File([copy], file.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" }) };
    }
  } catch { /* not a picture this browser can read */ }
  return { error: unreadable };
}
