import { asScript } from "@/features/seo/structured-data";

/** Data for search engines. Browsers do not run it, so it needs no script permission. */
export function StructuredData({ data }: { data: (Record<string, unknown> | null)[] }) {
  return data.filter((item) => item !== null).map((item, index) => (
    <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: asScript(item) }} />
  ));
}
