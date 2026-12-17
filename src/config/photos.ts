/**
 * The site's own photographs: what each shows, where it came from, and whether it is final. Kept free of image
 * imports so the production build's launch check (next.config.ts) can read it. The image files themselves are
 * listed in `photo-files.ts`, under the same file name.
 */
export type Photo = {
  /** The file in src/assets/photos, also listed in photo-files.ts. */
  file: string;
  alt: string;
  /** Where it came from and why we may use it. Required for every photograph. */
  source: string;
  focus?: string;
  /** A stand-in until the real one is chosen. The production build refuses to run while one is in use. */
  temporary?: boolean;
};

/**
 * The home page photograph, in its own colours (owner, 2026-12-09: "real professional home pic ... with real color").
 * A stock photograph of a real house, so it is never described as a listing. Set to null to show the line drawing.
 */
export const heroPhoto: Photo | null = {
  file: "hero-stone-wood-house-ottawa.jpg",
  alt: "A large stone and dark wood house on a green lawn, among trees, under a blue sky",
  source: "Eli Chamoun (NVISION3D) on Unsplash, a cottage in Ottawa, Ontario. Unsplash License. https://unsplash.com/photos/O-5-CGbQSUc",
  focus: "62% 50%",
} as Photo | null;

/**
 * The agent's portrait, on the home and About pages. A recent, professional photograph that the agent supplies and
 * agrees to publish. Until it is set, both pages show a labelled box and the production build refuses to run.
 */
export const agentPortrait: Photo | null = {
  file: "agent-portrait.jpg",
  alt: "Abdul Qadeer Ahmadi in a grey suit jacket, with mountains and a lake behind him",
  source: "Supplied by the agent on 2026-12-09: cropped from a screenshot of his own advertisement, with its text and icons cut away.",
  focus: "50% 20%",
  // 456 x 570 pixels, soft on large and high-density screens. No larger original exists; the owner accepted this
  // photograph for launch on 2026-12-17. Replace it if a full-size original becomes available.
} as Photo | null;
