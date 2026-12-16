import type { Photo, PublicProperty } from "@/features/properties/types";
import { DemoElevation } from "./demo-elevation";
import { DemoPhoto, demoPhotoFor } from "./demo-photo";

/** Photographs are served by the site itself, and only while their listing is public (see /listing-photos). */
export const photoSource = (photo: Photo, size: "card" | "full") =>
  `/listing-photos/${size === "card" ? photo.path.replace(/\.webp$/, "-card.webp") : photo.path}`;

export function ListingPhoto({ photo, size, eager = false }: { photo: Photo; size: "card" | "full"; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already resized and compressed when uploaded
    <img src={photoSource(photo, size)} alt={photo.alt} width={photo.width} height={photo.height}
      loading={eager ? "eager" : "lazy"} decoding="async" className="absolute inset-0 size-full object-cover" />
  );
}

/** A listing's cover photograph; for a demonstration home, a labelled stock photograph; otherwise its line drawing. */
export function ListingPicture({ property }: { property: Pick<PublicProperty, "photo" | "drawing" | "slug" | "isDemo"> }) {
  if (property.photo) return <ListingPhoto photo={property.photo} size="card" />;
  const stock = property.isDemo ? demoPhotoFor(property.slug) : undefined;
  return stock ? <DemoPhoto photo={stock} size="card" /> : <DemoElevation kind={property.drawing} />;
}
