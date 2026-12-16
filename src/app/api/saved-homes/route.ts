import { getPropertiesBySlug, MAX_SAVED } from "@/features/properties/service";

/** Current public details of the homes a visitor has saved. Anything no longer advertised is simply absent. */
export async function GET(request: Request) {
  const slugs = (new URL(request.url).searchParams.get("homes") ?? "").slice(0, MAX_SAVED * 81).split(",");
  return Response.json({ homes: await getPropertiesBySlug(slugs) }, { headers: { "Cache-Control": "no-store" } });
}
