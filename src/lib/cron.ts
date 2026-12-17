import "server-only";
import { timingSafeEqual } from "node:crypto";

/** True only for the scheduler, which sends `Authorization: Bearer <CRON_SECRET>`. Compared in constant time. */
export function fromScheduler(request: Request, env: Record<string, string | undefined> = process.env) {
  const secret = env.CRON_SECRET?.trim() ?? "";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return secret.length >= 32 && given.length === wanted.length && timingSafeEqual(given, wanted);
}

export const refused = () => Response.json({ error: "forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
