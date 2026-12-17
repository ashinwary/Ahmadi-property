import { isPublicSite } from "@/config/stage";
import { publicRpc } from "@/lib/supabase/public";
import type { Criteria } from "./criteria";
import { databaseRepository } from "./database-repository";
import { demoRecords } from "./demo-records";
import { inOrder, isVisible, matches, toDetails, toPublic } from "./rules";
import type { PropertyDetails, PropertyRecord, PublicProperty } from "./types";

/** The only way to read listings. The database and demonstration versions pass the same tests. */
export interface PropertyRepository {
  search(criteria: Criteria, offset: number, limit: number): Promise<{ homes: PublicProperty[]; total: number }>;
  featured(limit: number): Promise<PublicProperty[]>;
  bySlugs(slugs: string[]): Promise<PublicProperty[]>;
  details(slug: string): Promise<PropertyDetails | null>;
}

export function memoryRepository(records: PropertyRecord[], now = () => new Date()): PropertyRepository {
  const visible = () => records.filter((home) => isVisible(home, now()));
  return {
    async search(criteria, offset, limit) {
      const found = inOrder(visible().filter((home) => matches(home, criteria)), criteria.sort);
      return { homes: found.slice(offset, offset + limit).map(toPublic), total: found.length };
    },
    async featured(limit) {
      return inOrder(visible().filter((home) => home.isFeatured && home.status === "active"), "newest").slice(0, limit).map(toPublic);
    },
    async bySlugs(slugs) {
      const found = visible();
      return slugs.flatMap((slug) => found.filter((home) => home.slug === slug).map(toPublic));
    },
    async details(slug) {
      const home = visible().find((one) => one.slug === slug);
      return home ? toDetails(home) : null;
    },
  };
}

const rpc = publicRpc();

/** The database when one is configured. Otherwise demonstration homes, which never reach the public site. */
export const repository = rpc ? databaseRepository(rpc) : memoryRepository(isPublicSite ? [] : demoRecords);
export const dataSource = rpc ? "database" : isPublicSite ? "none" : "demonstration";
