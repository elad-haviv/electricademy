import { createHash, timingSafeEqual } from "node:crypto";
import { asc, isNotNull, ne } from "drizzle-orm";
import { contentEdits, contentRequests, getDb } from "@electricademy/db";

export const dynamic = "force-dynamic";

const hash = (s: string) => createHash("sha256").update(s).digest();

/**
 * What the owner changed on the site and the notes that wait, for `pnpm content:pull`. Read only, and only with the
 * token in CONTENT_PULL_TOKEN; without one set, the address does not exist. Drafts stay on the site.
 */
export async function GET(request: Request) {
  const token = process.env.CONTENT_PULL_TOKEN;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || token.length < 32 || !timingSafeEqual(hash(sent), hash(token))) return new Response("Not found", { status: 404 });
  const db = getDb();
  const [edits, notes] = await Promise.all([
    db.select({ key: contentEdits.key, value: contentEdits.value, updatedAt: contentEdits.updatedAt }).from(contentEdits).where(isNotNull(contentEdits.value)).orderBy(asc(contentEdits.key)),
    db.select().from(contentRequests).where(ne(contentRequests.status, "closed")).orderBy(asc(contentRequests.id)),
  ]);
  return Response.json({ edits, notes }, { headers: { "cache-control": "no-store" } });
}
