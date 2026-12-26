import "server-only";
import { cache } from "react";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, posts, threads, users } from "@electricademy/db";
import { authorColumns, listThreads, type Author, type ThreadRow } from "./community/store";
import { listArticles } from "./edits/catalog";
import { visibleTo } from "./visibility";

/** The public profile of a user. Only what they wrote themselves is on it: no email, no account name, no progress. */
export interface Profile extends Author {
  bio: string | null;
  joinedAt: Date;
}

/** null for an account that has not chosen a name: it has no profile. */
export const getProfile = cache(async (id: string): Promise<Profile | null> => {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) return null;
  const [row] = await getDb().select({ ...authorColumns, bio: users.bio, joinedAt: users.createdAt }).from(users).where(and(eq(users.id, id), isNotNull(users.displayName))).limit(1);
  return row ?? null;
});

export const articlesBy = async (id: string) => (await listArticles().then(visibleTo)).filter((a) => a.writer === id);

export interface ReplyRow {
  id: number;
  threadId: number;
  title: string;
  excerpt: string;
  createdAt: Date;
}

/** The latest discussions and replies of a member, only the ones that everyone sees. */
export async function activityOf(id: string): Promise<{ threads: ThreadRow[]; replies: ReplyRow[] }> {
  const [opened, replies] = await Promise.all([
    listThreads({ author: id, limit: 5 }),
    getDb()
      .select({ id: posts.id, threadId: threads.id, title: threads.title, excerpt: sql<string>`left(${posts.body}, 240)`, createdAt: posts.createdAt })
      .from(posts)
      .innerJoin(threads, eq(threads.id, posts.threadId))
      .where(and(eq(posts.authorId, id), isNull(posts.hiddenAt), isNull(posts.deletedAt), isNull(threads.hiddenAt)))
      .orderBy(desc(posts.id))
      .limit(5),
  ]);
  return { threads: opened.rows.filter((t) => !t.hidden), replies };
}
