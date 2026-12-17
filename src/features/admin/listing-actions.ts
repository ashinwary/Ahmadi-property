"use server";

import { redirect } from "next/navigation";
import { parseConsent, parseListing } from "./forms";
import { preparePhoto, removePhotos, storePhoto } from "./photos";
import { attempt, requireAdmin, typed, type ActionResult } from "./session";

const listingPage = (id: number) => `/admin/listings/${id}`;

export async function saveListing(id: number | null, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const parsed = parseListing(form);
  if (!parsed.ok) return { error: "Some details need attention. Each one is marked below.", errors: parsed.errors, values: await typed(form) };
  const result = await attempt(async () => {
    const saved = await store.saveListing(id, parsed.value);
    if (id === null) redirect(`${listingPage(saved)}?created=1`);
    return { done: "Listing saved." };
  });
  return result?.error ? { ...result, values: await typed(form) } : result;
}

export async function deleteListing(id: number) {
  const { store, client } = await requireAdmin({ owner: true });
  const paths = await store.deleteListing(id);
  await removePhotos(client, paths);
  redirect("/admin/listings?deleted=1");
}

export async function addConsent(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const parsed = parseConsent(form);
  if (!parsed.ok) return { error: "The consent needs attention.", errors: parsed.errors, values: await typed(form) };
  return attempt(async () => {
    await store.addConsent(id, parsed.value);
    return { done: "Consent recorded. Now set the advertising dates on the listing to match it." };
  });
}

/** The seller or buyer took a permission back. The database takes the listing down if nothing else covers it. */
export async function withdrawConsent(listingId: number, consentId: number): Promise<ActionResult> {
  const { store } = await requireAdmin();
  let tookDown = false;
  const result = await attempt(async () => { tookDown = await store.withdrawConsent(consentId); });
  if (result?.error) return result;
  redirect(`${listingPage(listingId)}?withdrawn=${tookDown ? "hidden" : "recorded"}#consents`);
}

export async function uploadPhoto(id: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store, client } = await requireAdmin();
  const alt = String(form.get("alt") ?? "").trim();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photograph to upload." };
  if (alt.length < 5 || alt.length > 300) {
    return { error: "Describe the photograph in 5 to 300 characters, for example: Kitchen with a white island and two windows." };
  }
  return attempt(async () => {
    const photo = await preparePhoto(file);
    const path = await storePhoto(client, id, photo);
    try {
      await store.addImage(id, { path, alt, width: photo.width, height: photo.height });
    } catch (error) {
      await removePhotos(client, [path]);
      throw error;
    }
    return { done: "Photograph added." };
  });
}

export async function describePhoto(imageId: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store } = await requireAdmin();
  const alt = String(form.get("alt") ?? "").trim();
  if (alt.length < 5 || alt.length > 300) return { error: "Describe the photograph in 5 to 300 characters." };
  return attempt(async () => {
    await store.updateImage(imageId, alt);
    return { done: "Description saved." };
  });
}

/** Small photograph changes. Each returns to the listing, with a message only when something went wrong. */
export async function changePhoto(listingId: number, imageId: number, _: ActionResult, form: FormData): Promise<ActionResult> {
  const { store, client } = await requireAdmin();
  const change = form.get("change");
  const result = await attempt(async () => {
    if (change === "cover") await store.setCover(imageId);
    if (change === "earlier" || change === "later") await store.moveImage(imageId, change === "earlier" ? -1 : 1);
    if (change === "remove") await removePhotos(client, [await store.deleteImage(imageId)]);
  });
  if (result?.error) return result;
  redirect(`${listingPage(listingId)}#photos`);
}
