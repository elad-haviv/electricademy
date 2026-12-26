import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { communityLog, posts, threads, users } from "@electricademy/db";
import { giveXp, takeBackXp } from "../xpStore";
import { db } from "./tx";

/**
 * Brings the XP for "the answer that helped" in line with the discussion as it is now. Called after anything that can
 * change it: a mark, a safety warning, a reply that was deleted, hidden or brought back. Nobody gets XP for their own
 * question, and a manager gets none for a mark of their own. Hiding the whole discussion takes nothing from the helper.
 */
export async function syncHelpXp(threadId: number): Promise<void> {
  // a mark and a manager's decision at the same moment: the second one sees what the first one did
  await db().select({ id: threads.id }).from(threads).where(eq(threads.id, threadId)).for("update");
  const [row] = await db()
    .select({ asker: threads.authorId, byManager: threads.acceptedByManager, helper: posts.authorId, role: users.role, hiddenAt: posts.hiddenAt, deletedAt: posts.deletedAt, warned: communityLog.id })
    .from(threads)
    .innerJoin(posts, eq(posts.id, threads.acceptedPostId))
    .innerJoin(users, eq(users.id, posts.authorId))
    .leftJoin(communityLog, and(eq(communityLog.postId, posts.id), eq(communityLog.kind, "warn"), isNull(communityLog.undoneAt)))
    .where(eq(threads.id, threadId))
    .limit(1);
  const helped = row && !row.hiddenAt && !row.deletedAt && !row.warned && row.helper !== row.asker && !(row.byManager && row.role === "admin");
  const award = { kind: "help", ref: `thread:${threadId}` } as const;
  await takeBackXp(db(), { ...award, except: helped ? row.helper : undefined });
  if (helped) await giveXp(db(), { ...award, userId: row.helper });
}
