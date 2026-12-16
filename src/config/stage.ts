/** Demonstration homes exist only before launch. */
export const isPublicSite = process.env.VERCEL_ENV === "production";

/** A Vercel preview, shared with clients for review: the site as visitors would see it, plus a preview notice. */
export const isClientPreview = process.env.VERCEL_ENV === "preview";

/** Owner notes, and sections that only explain what is missing, appear only on the owner's own computer. */
export const showOwnerNotes = !isPublicSite && !isClientPreview;
