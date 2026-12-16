import "server-only";
import { randomUUID } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import type { SessionClient } from "@/lib/supabase/session";
import { AdminError } from "./errors";

/**
 * Listing photographs are re-encoded before storage: turned upright, resized, and saved without the location,
 * camera and date details a phone adds. Two copies are kept: full size for the gallery, smaller for cards.
 */

export const photoBucket = "property-images";
const largest = 15 * 1024 * 1024;
export const cardPath = (path: string) => path.replace(/\.webp$/, "-card.webp");

export async function preparePhoto(file: File) {
  if (file.size === 0) throw new AdminError("Choose a photograph to upload.");
  if (file.size > largest) throw new AdminError("That photograph is larger than 15 MB. Export a smaller copy and try again.");
  const input = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    metadata = await sharp(input).metadata();
  } catch {
    throw new AdminError("That file is not a photograph this dashboard can read. Use a JPEG, PNG or WebP image.");
  }
  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) throw new AdminError("Use a JPEG, PNG or WebP photograph.");
  const upright = sharp(input, { autoOrient: true });
  const { width, height } = metadata.autoOrient;
  if (Math.max(width, height) < 1200) throw new AdminError("That photograph is too small for a listing. Use one at least 1200 pixels on its longer side.");
  const full = await upright.clone().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const card = await upright.clone().resize({ width: 960, height: 960, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return { full: full.data, card, width: full.info.width, height: full.info.height };
}

export async function storePhoto(client: SessionClient, listingId: number, photo: Awaited<ReturnType<typeof preparePhoto>>) {
  const path = `${listingId}/${randomUUID()}.webp`;
  const bucket = client.storage.from(photoBucket);
  const options = { contentType: "image/webp", cacheControl: "31536000", upsert: false };
  const first = await bucket.upload(path, photo.full, options);
  const second = first.error ? first : await bucket.upload(cardPath(path), photo.card, options);
  if (first.error || second.error) {
    console.error(`Photograph upload failed: ${(first.error ?? second.error)?.message ?? ""}`.slice(0, 200));
    await removePhotos(client, [path]);
    throw new AdminError("The photograph could not be stored. Please try again.");
  }
  return path;
}

export async function removePhotos(client: SessionClient, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await client.storage.from(photoBucket).remove(paths.flatMap((path) => [path, cardPath(path)]));
  if (error) console.error(`Photograph removal failed for ${paths.length} files`);
}
