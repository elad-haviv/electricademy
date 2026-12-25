import "server-only";
import { cache } from "react";
import { and, desc, eq, like, lt, notLike, sql } from "drizzle-orm";
import { contentEdits, contentRevisions, getDb, users } from "@electricademy/db";
import type { ContentEdit } from "./types";

export type EditMap = ReadonlyMap<string, ContentEdit>;

/**
 * The last edits this server has read. When the database is down the site goes on with them, so a page that the owner
 * has hidden does not come back. A server that never read any does not know what is hidden: everything is
 * (`known: false`).
 */
const memory = globalThis as unknown as { __contentEdits?: { fields: EditMap; bodies: Map<string, ContentEdit | null> } };

/** Every edit but the texts of the lessons and articles, which are read one at a time. */
export const readEdits = cache(async (): Promise<{ edits: EditMap; known: boolean }> => {
  try {
    const rows = await getDb().select().from(contentEdits).where(notLike(contentEdits.key, "%#body"));
    const fields: EditMap = new Map(rows.map((r) => [r.key, r]));
    memory.__contentEdits = { fields, bodies: memory.__contentEdits?.bodies ?? new Map() };
    return { edits: fields, known: true };
  } catch (error) {
    console.error("[edits] could not read the edits", error);
    const last = memory.__contentEdits?.fields;
    return last ? { edits: last, known: true } : { edits: new Map(), known: false };
  }
});

/** One edit, straight from the database; for a text also the last one that was read, when the database is down. */
export const readEdit = cache(async (key: string): Promise<ContentEdit | undefined> => {
  if (!key.endsWith("#body")) return (await readEdits()).edits.get(key);
  const bodies = (memory.__contentEdits ??= { fields: new Map(), bodies: new Map() }).bodies;
  try {
    const [row] = await getDb().select().from(contentEdits).where(eq(contentEdits.key, key)).limit(1);
    bodies.set(key, row ?? null);
    return row;
  } catch (error) {
    console.error("[edits] could not read a text", error);
    return bodies.get(key) ?? undefined;
  }
});

export const listBodyEdits = cache(() => getDb().select().from(contentEdits).where(like(contentEdits.key, "%#body")));

export type EditChange =
  /** On the site now. A draft of the same field is done with. */
  | { action: "publish"; value: unknown; base: unknown }
  /** Kept for later. */
  | { action: "draft"; value: unknown; base: unknown }
  /** Drop the draft. */
  | { action: "discard" }
  /** Back to the repository's version. */
  | { action: "reset" };

/**
 * Saves one change and its history row. Returns the new revision, or null when someone saved after `revision` was read
 * (0 = there was nothing yet). `before` is what the site showed, for undo.
 */
export async function writeEdit(key: string, change: EditChange, revision: number, actorId: string): Promise<number | null> {
  return getDb().transaction(async (tx) => {
    const [row] = await tx.select().from(contentEdits).where(eq(contentEdits.key, key)).for("update").limit(1);
    if ((row?.revision ?? 0) !== revision) return null;
    const next = {
      value: change.action === "publish" ? change.value : change.action === "reset" ? null : (row?.value ?? null),
      base: change.action === "publish" ? change.base : change.action === "reset" ? null : (row?.base ?? null),
      draft: change.action === "draft" ? change.value : null,
      draftBase: change.action === "draft" ? change.base : null,
      revision: revision + 1,
      updatedAt: new Date(),
    };
    const saved = row
      ? await tx.update(contentEdits).set(next).where(eq(contentEdits.key, key)).returning({ revision: contentEdits.revision })
      : await tx.insert(contentEdits).values({ key, ...next }).onConflictDoNothing().returning({ revision: contentEdits.revision });
    if (!saved[0]) return null;
    const ofDraft = change.action === "draft" || change.action === "discard";
    await tx.insert(contentRevisions).values({
      key,
      action: change.action,
      before: (ofDraft ? row?.draft : row?.value) ?? null,
      after: "value" in change ? change.value : null,
      actorId,
    });
    return saved[0].revision;
  });
}

const HISTORY_PAGE = 50;

/** The latest changes, newest first; `before` is the id to go on from. */
export async function listHistory({ before, key, item }: { before?: number; key?: string; /** "<kind>:<id>" */ item?: string } = {}) {
  const rows = await getDb()
    .select({
      id: contentRevisions.id,
      key: contentRevisions.key,
      action: contentRevisions.action,
      before: contentRevisions.before,
      after: contentRevisions.after,
      at: contentRevisions.createdAt,
      actor: users.name,
    })
    .from(contentRevisions)
    .leftJoin(users, eq(users.id, contentRevisions.actorId))
    .where(and(before ? lt(contentRevisions.id, before) : undefined, key ? eq(contentRevisions.key, key) : undefined, item ? like(contentRevisions.key, `${item.replace(/[%_\\]/g, "\\$&")}#%`) : undefined))
    .orderBy(desc(contentRevisions.id))
    .limit(HISTORY_PAGE + 1);
  return { rows: rows.slice(0, HISTORY_PAGE), more: rows.length > HISTORY_PAGE };
}

export async function readRevision(id: number) {
  const [row] = await getDb().select().from(contentRevisions).where(eq(contentRevisions.id, id)).limit(1);
  return row ?? null;
}

/** Where a file of the media library is used: the keys of the edits, published or draft, that hold its address. */
export async function editsHolding(text: string): Promise<string[]> {
  const pattern = `%${text.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await getDb()
    .select({ key: contentEdits.key })
    .from(contentEdits)
    .where(sql`${contentEdits.value}::text like ${pattern} or ${contentEdits.draft}::text like ${pattern}`);
  return rows.map((r) => r.key);
}
