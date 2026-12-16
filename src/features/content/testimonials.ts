import { z } from "zod";
import { publicRpc } from "@/lib/supabase/public";

const testimonials = z.array(z.object({ name: z.string(), quote: z.string() })).max(50);

/** Testimonials an admin published, with the client's consent still in force. None until a database is connected, and none if it cannot be read: the homepage matters more. */
export async function publishedTestimonials() {
  const rpc = publicRpc();
  if (!rpc) return [];
  try {
    return testimonials.parse(await rpc("published_testimonials", {}));
  } catch (error) {
    console.error(`Testimonials could not be read: ${error instanceof Error ? error.name : "unknown"}`);
    return [];
  }
}
