import "server-only";
import { cache } from "react";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { ArticleDoc } from "@electricademy/content";
import { getDb, users } from "@electricademy/db";
import { authorColumns, type Author } from "./community/store";

/**
 * Who wrote an article: a user of the site, with the name they chose for their public profile. Until they choose one the
 * article is signed with its `author` text ("צוות Electricademy"), so a name from Google never appears by itself.
 */
export type Writer = Author & { bio: string | null };

const findWriter = cache(async (id: string): Promise<Writer | null> => {
  try {
    const [row] = await getDb().select({ ...authorColumns, bio: users.bio }).from(users).where(and(eq(users.id, id), isNotNull(users.displayName))).limit(1);
    return row ?? null;
  } catch (error) {
    // the articles must not go down with the database
    console.error("[writers] could not read a writer", error);
    return null;
  }
});

export const writerOf = async (article: Pick<ArticleDoc, "writer">): Promise<Writer | null> => (article.writer ? findWriter(article.writer) : null);

/** Those who may be given as the writer of an article. */
const mayWrite = inArray(users.role, ["admin", "author"]);

export async function isWriter(id: string): Promise<boolean> {
  return (await getDb().$count(users, and(eq(users.id, id), mayWrite))) > 0;
}

/** For managers: the writer's name in the history of changes. */
export async function writerLabel(id: string): Promise<string> {
  return (await writerOptions(id)).find((o) => o.value === id)?.label ?? "משתמש שנמחק";
}

/** The choices of the management dialog. `current` stays among them whatever became of its role. */
export async function writerOptions(current: string): Promise<{ value: string; label: string }[]> {
  const rows = await getDb()
    .select({ id: users.id, chosen: users.displayName, name: users.name })
    .from(users)
    .where(or(mayWrite, eq(users.id, current)));
  return [
    { value: "", label: "צוות Electricademy" },
    ...rows.map((r) => ({ value: r.id, label: r.chosen ?? `${r.name ?? "בלי שם"} (עוד לא נבחר שם לתצוגה, ולכן יופיע "צוות Electricademy")` })),
  ];
}
