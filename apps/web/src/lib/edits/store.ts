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
const memory = globalThis as unknown as { __contentFields?: { edits: EditMap; bodyKeys: ReadonlySet<string> }; __contentBodies?: Map<string, ContentEdit> };

/** Every edit but the texts of the lessons and articles, which are read one at a time. */
export const readEdits = cache(async (): Promise<{ edits: EditMap; /** Texts that have an edit. */ bodyKeys: ReadonlySet<string>; known: boolean }> => {
  try {
    const [rows, bodies] = await Promise.all([
      getDb().select().from(contentEdits).where(notLike(contentEdits.key, "%#body")),
      getDb().select({ key: contentEdits.key }).from(contentEdits).where(like(contentEdits.key, "%#body")),
    ]);
    const last = { edits: new Map(rows.map((r) => [r.key, r])), bodyKeys: new Set(bodies.map((r) => r.key)) };
    memory.__contentFields = last;
    return { ...last, known: true };
  } catch (error) {
    console.error("[edits] could not read the edits", error);
    const last = memory.__contentFields;
    return last ? { ...last, known: true } : { edits: new Map(), bodyKeys: new Set(), known: false };
  }
});

/**
 * One edit; a text comes straight from the database, or as it was last read when the database is down. A text that
 * is known to have an edit and was never read is an error and not the repository's version: what the owner took out
 * of a page must not come back.
 */
export const readEdit = cache(async (key: string): Promise<ContentEdit | undefined> => {
  const { edits, bodyKeys, known } = await readEdits();
  if (!key.endsWith("#body")) return edits.get(key);
  if (known && !bodyKeys.has(key)) return undefined;
  const bodies = (memory.__contentBodies ??= new Map());
  try {
    const [row] = await getDb().select().from(contentEdits).where(eq(contentEdits.key, key)).limit(1);
    if (row) bodies.set(key, row);
    return row;
  } catch (error) {
    const last = bodies.get(key);
    if (!last) throw error;
    console.error("[edits] could not read a text", error);
    return last;
  }
});

export const listBodyEdits = cache(() => getDb().select().from(contentEdits).where(like(contentEdits.key, "%#body")));

export type EditChange =
  /** On the site now. `draftDone`: what was saved came out of the draft, so the draft goes. */
  | { action: "publish"; value: unknown; base: unknown; draftDone?: boolean }
  /** Kept for later. */
  | { action: "draft"; value: unknown; base: unknown }
  /** Drop the draft. */
  | { action: "discard" }
  /** Back to the repository's version. A draft stays. */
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
      ...(change.action === "draft"
        ? { draft: change.value, draftBase: change.base }
        : change.action === "discard" || (change.action === "publish" && change.draftDone)
          ? { draft: null, draftBase: null }
          : { draft: row?.draft ?? null, draftBase: row?.draftBase ?? null }),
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
      beforeBase: (ofDraft ? row?.draftBase : row?.base) ?? null,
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
