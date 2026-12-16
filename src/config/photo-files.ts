import type { StaticImageData } from "next/image";
import type { Photo } from "./photos";
import agentPortrait from "@/assets/photos/agent-portrait.jpg";
import heroHouse from "@/assets/photos/hero-stone-wood-house-ottawa.jpg";

/** The image files for the photographs described in photos.ts. Add a line here when a photograph is added. */
const files: Record<string, StaticImageData> = {
  "agent-portrait.jpg": agentPortrait,
  "hero-stone-wood-house-ottawa.jpg": heroHouse,
};

export function imageOf(photo: Photo): StaticImageData {
  const image = files[photo.file];
  if (!image) throw new Error(`${photo.file} is described in photos.ts but not listed in photo-files.ts`);
  return image;
}
