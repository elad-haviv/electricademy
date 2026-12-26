"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { contentRequests, getDb, givePro, revokePro } from "@electricademy/db";
import { VIEW_COOKIE, viewMode } from "../manageMode";
import { layoutSchema, type CategoryKind, type CategoryLayout, type LayoutKind } from "../categories";
import { readLayout, writeLayout } from "../categoryStore";
import { applyListChange, listChangeSchema, type ListChange } from "../levels";
import { listMedia, listSitePictures, mediaUsage, removeMedia, setMediaAlt, type MediaItem, type SitePicture } from "../media";
import { canManage, getSignedInUser } from "../session";
import { isWriter } from "../writers";
import { baseItem, editorState, itemInfo as readItemInfo, publicPartner, twinOf, type ItemInfo } from "./info";
import { articleMetaSchema, EDIT_KINDS, editKey, FIELDS, parseCategoryKey, parseHeadingKey, parseKey, valueSchema, type EditKind } from "./keys";
import { resolveField } from "./resolve";
import { changeSection, DocError, fromDoc, mergeBody, type DocNode, type SectionChange } from "./mdx";
import { listHistory, readEdit, readEdits, readRevision, writeEdit, type EditChange } from "./store";

/**
 * Everything the owner does from inside the site. Each function is reachable by a direct POST, so each one checks
 * by itself who is asking (`manager`) and what was sent.
 */

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; reason?: "signed-out" | "stale" };

const SIGNED_OUT = { ok: false, reason: "signed-out", error: "צריך להתחבר שוב. הטקסט לא יאבד." } as const;
const STALE = { ok: false, reason: "stale", error: "התוכן השתנה בינתיים במקום אחר. צריך לרענן ולנסות שוב." } as const;
const FAILED = { ok: false, error: "השמירה נכשלה. אפשר לנסות שוב." } as const;

async function manager<T extends object = object>(run: (userId: string) => Promise<Result<T>>): Promise<Result<T>> {
  const user = await getSignedInUser();
  if (!user || !(await canManage())) return SIGNED_OUT;
  try {
    return await run(user.id);
  } catch (error) {
    if (error instanceof DocError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "קלט לא תקין" };
    console.error("[edits] action failed", error);
    return FAILED;
  }
}

const refreshSite = () => revalidatePath("/", "layout");
const itemId = z.object({ kind: z.enum(EDIT_KINDS), id: z.string().max(200) });
const revision = z.number().int().min(0);

export async function getItemInfo(kind: EditKind, id: string): Promise<Result<{ info: ItemInfo }>> {
  return manager(async () => {
    const item = itemId.parse({ kind, id });
    const info = await readItemInfo(item.kind, item.id);
    return info ? { ok: true, info } : { ok: false, error: "הפריט לא נמצא" };
  });
}

const saveInput = z.object({ key: z.string().max(300), value: z.unknown(), revision, mode: z.enum(["publish", "draft"]) });

/** Saves one field, on the site or as a draft. Every field but a text with formatting and the publicity flag. */
export async function saveField(input: { key: string; value: unknown; revision: number; mode: "publish" | "draft" }): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const p = saveInput.parse(input);
    const key = parseKey(p.key);
    if (!key || key.field === "body" || key.field === "public" || key.field === "created") return { ok: false, error: "אי אפשר לערוך את השדה הזה" };
    const base = await baseItem(key.kind, key.id);
    if (!base || base[key.field] === undefined) return { ok: false, error: "הפריט לא נמצא" };
    const value = valueSchema({ kind: key.kind, id: key.id, field: key.field }).parse(p.value);
    if (key.field === "writer" && value && !(await isWriter(String(value)))) return { ok: false, error: "אין משתמש כזה שיכול להיות כותב" };
    return write(p.key, { action: p.mode, value, base: base[key.field] ?? null, draftDone: true }, p.revision, userId);
  });
}

async function write(key: string, change: EditChange, at: number, userId: string): Promise<Result<{ revision: number }>> {
  const saved = await writeEdit(key, change, at, userId);
  if (saved === null) return STALE;
  refreshSite();
  return { ok: true, revision: saved };
}

/** Drops the draft, or the owner's published version, of a field. */
export async function dropEdit(key: string, what: "discard" | "reset", at: number): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    if (!parseKey(key)) {
      // an edit of an item that no longer exists can only be dropped
      if (!(await readEdits()).edits.has(key) && !key.endsWith("#body")) return { ok: false, error: "השינוי לא נמצא" };
    }
    return write(z.string().max(300).parse(key), { action: z.enum(["discard", "reset"]).parse(what) }, revision.parse(at), userId);
  });
}

/** The owner chooses their own version over a newer one in the repository. */
export async function keepMine(key: string, at: number): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const k = parseKey(key);
    const edit = (await readEdits()).edits.get(key);
    const base = k && (await baseItem(k.kind, k.id));
    if (!k || !edit || !base) return { ok: false, error: "השינוי לא נמצא" };
    return write(key, { action: "publish", value: edit.value, base: base[k.field] ?? null }, revision.parse(at), userId);
  });
}

async function setPublicity(kind: EditKind, id: string, value: boolean, userId: string, at?: number): Promise<Result<{ revision: number }>> {
  const base = await baseItem(kind, id);
  if (typeof base?.public !== "boolean") return { ok: false, error: "הפריט לא נמצא" };
  const key = editKey(kind, id, "public");
  const edit = (await readEdits()).edits.get(key);
  // nothing to change, and nothing to write in the history
  if (at === undefined && resolveField(edit, base.public).value === value) return { ok: true, revision: edit?.revision ?? 0 };
  return write(key, { action: "publish", value, base: base.public }, at ?? edit?.revision ?? 0, userId);
}

/** Publishes or hides an item, and with it the course or the track that shows the same content. */
export async function setPublic(kind: EditKind, id: string, value: boolean, at: number): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const item = itemId.parse({ kind, id });
    const on = z.boolean().parse(value);
    // the one it depends on first, so that no moment shows the track without its course
    const partner = publicPartner(item.kind, item.id, on);
    if (partner) {
      const done = await setPublicity(partner.kind, partner.id, on, userId);
      if (!done.ok) return done;
    }
    return setPublicity(item.kind, item.id, on, userId, revision.parse(at));
  });
}

/** Publishes or hides several items of the management centre's table. */
export async function setPublicMany(items: { kind: EditKind; id: string }[], value: boolean): Promise<Result<{ done: number }>> {
  return manager(async (userId) => {
    const list = z.array(itemId).min(1).max(200).parse(items);
    const on = z.boolean().parse(value);
    let done = 0;
    for (const { kind, id } of list) {
      const partner = publicPartner(kind, id, on);
      if (partner) await setPublicity(partner.kind, partner.id, on, userId);
      if ((await setPublicity(kind, id, on, userId)).ok) done++;
    }
    return done === list.length ? { ok: true, done } : { ok: false, error: `${done} מתוך ${list.length} עודכנו. אפשר לרענן ולנסות שוב את השאר.` };
  });
}

/* ───────────── Texts ───────────── */

const docSchema = z.custom<DocNode>((v) => {
  // depth and size only: the conversion itself accepts nothing it does not know
  let left = 20_000;
  const ok = (n: unknown, depth: number): boolean => {
    if (!n || typeof n !== "object" || depth > 12 || left-- <= 0) return false;
    const { type, content, text } = n as DocNode;
    return typeof type === "string" && (text === undefined || typeof text === "string") && (content === undefined || (Array.isArray(content) && content.every((c) => ok(c, depth + 1))));
  };
  return ok(v, 0);
}, "העמוד גדול מדי או לא תקין");

const bodyKey = z.object({ kind: z.enum(["lesson", "article"]), id: z.string().max(200) });

/**
 * Saves a text from the visual editor. The document holds no code: see ./mdx. `base` is the repository's text that the
 * editor was opened on: a change made there since then is merged in and not lost. It only decides what counts as
 * changed; nothing of it reaches the page.
 */
export async function saveBody(input: { kind: "lesson" | "article"; id: string; doc: unknown; base: string; revision: number; mode: "publish" | "draft" }): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const { kind, id } = bodyKey.parse(input);
    const state = await editorState(kind, id);
    if (!state) return { ok: false, error: "העמוד לא נמצא" };
    if (state.revision !== revision.parse(input.revision)) return STALE;
    if (state.conflicts.length && input.mode === "publish") return { ok: false, error: "קודם צריך לבחור נוסח בקטעים שהשתנו." };
    const text = fromDoc(docSchema.parse(input.doc), state.text, [state.base, state.published]);
    return write(editKey(kind, id, "body"), { action: z.enum(["publish", "draft"]).parse(input.mode), value: text, base: z.string().max(1_000_000).parse(input.base), draftDone: true }, state.revision, userId);
  });
}

/* The sections of a text, from the contents list beside it. `name` is the heading as the owner sees it. */

export async function removeSection(input: { kind: "lesson" | "article"; id: string; index: number; name: string; revision: number }): Promise<Result<{ revision: number }>> {
  return manager((userId) => section(input, { type: "remove" }, userId, input.revision));
}

export async function moveSection(input: { kind: "lesson" | "article"; id: string; index: number; name: string; to: number; revision: number }): Promise<Result<{ revision: number }>> {
  return manager((userId) => section(input, { type: "move", to: z.number().int().min(0).parse(input.to) }, userId, input.revision));
}

/**
 * Renames a heading of a text or a category (isNamed). Several of one text can be saved one after the other, so what
 * counts is the name the owner saw and not the revision.
 */
export async function saveNamed(input: { key: string; name: string; text: string }): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const key = parseHeadingKey(z.string().max(300).parse(input.key));
    const category = parseCategoryKey(input.key);
    if (category) {
      const { layout, revision: at } = await readLayout(category.kind);
      if (layout.categories.find((c) => c.id === category.id)?.name !== z.string().parse(input.name).trim()) return STALE;
      return divide(category.kind, { ...layout, categories: layout.categories.map((c) => (c.id === category.id ? { ...c, name: input.text } : c)) }, at);
    }
    if (!key) return { ok: false, error: "הכותרת לא נמצאה" };
    return section({ ...key, name: input.name }, { type: "rename", text: z.string().max(200, "הכותרת ארוכה מדי").parse(input.text) }, userId);
  });
}

async function section(input: { kind: "lesson" | "article"; id: string; index: number; name: string }, change: SectionChange, userId: string, seen?: number): Promise<Result<{ revision: number }>> {
  const { kind, id } = bodyKey.parse(input);
  const state = await editorState(kind, id);
  if (!state) return { ok: false, error: "העמוד לא נמצא" };
  if (change.type !== "rename" && state.revision !== revision.parse(seen)) return STALE;
  // the draft would later bring back what is changed here
  if (state.isDraft) return { ok: false, error: "לתוכן הזה יש טיוטה שעוד לא באתר. קודם מעלים אותה לאתר או מוחקים אותה, בעורך התוכן." };
  if (state.conflicts.length) return { ok: false, error: "קודם צריך לבחור נוסח בקטעים שהשתנו, בעורך התוכן." };
  const text = changeSection(state.published, z.number().int().min(0).parse(input.index), z.string().max(1000).parse(input.name), change);
  if (text === null) return STALE;
  return write(editKey(kind, id, "body"), { action: "publish", value: text, base: state.base }, state.revision, userId);
}

/** The owner chose, for each place that both changed, which version stays. */
export async function resolveConflicts(input: { kind: "lesson" | "article"; id: string; revision: number; keep: ("mine" | "theirs")[] }): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const { kind, id } = bodyKey.parse(input);
    const keep = z.array(z.enum(["mine", "theirs"])).max(1000).parse(input.keep);
    const state = await editorState(kind, id);
    if (!state || typeof state.edit?.value !== "string") return { ok: false, error: "העמוד לא נמצא" };
    if (state.revision !== input.revision || state.conflicts.length !== keep.length) return STALE;
    const { text } = mergeBody(state.edit.value, String(state.edit.base ?? ""), state.base, keep);
    return write(editKey(kind, id, "body"), { action: "publish", value: text, base: state.base }, state.revision, userId);
  });
}

/* ───────────── Categories ───────────── */

async function divide(kind: LayoutKind, next: CategoryLayout, at: number): Promise<Result<{ revision: number }>> {
  const saved = await writeLayout(kind, layoutSchema.parse(next), at);
  if (saved === null) return STALE;
  refreshSite();
  return { ok: true, revision: saved };
}

const categoryKind = z.enum(["tracks", "articles"]);

/** Opens an empty category at the end of the list. `before` takes it away again. */
export async function addCategory(kind: CategoryKind, name: string): Promise<Result<{ revision: number; before: CategoryLayout }>> {
  return manager(async () => {
    const { layout, revision: at } = await readLayout(categoryKind.parse(kind));
    const done = await divide(kind, { ...layout, categories: [...layout.categories, { id: `c-${Date.now().toString(36)}`, name: z.string().max(200).parse(name), items: [] }] }, at);
    return done.ok ? { ...done, before: layout } : done;
  });
}

/** Deletes a category. What was in it stays on the site, under "נושאים נוספים". `before` puts it back. */
export async function removeCategory(kind: CategoryKind, id: string, name: string): Promise<Result<{ revision: number; before: CategoryLayout }>> {
  return manager(async () => {
    const { layout, revision: at } = await readLayout(categoryKind.parse(kind));
    const gone = layout.categories.find((c) => c.id === id);
    if (gone?.name !== name) return STALE;
    const done = await divide(kind, { ...layout, categories: layout.categories.filter((c) => c !== gone), none: [...layout.none, ...gone.items] }, at);
    return done.ok ? { ...done, before: layout } : done;
  });
}

export async function restoreCategories(kind: CategoryKind, before: CategoryLayout, at: number): Promise<Result<{ revision: number }>> {
  return manager(async () => divide(categoryKind.parse(kind), before, revision.parse(at)));
}

/* ───────────── The lists that tracks are divided by ───────────── */

const trackList = z.enum(["levels", "tracks"]);

/**
 * One change to the levels, or to the categories of the tracks: to the list itself or to where one track is. It is made
 * to the list as it is now. `before` puts it back.
 */
export async function changeList(list: "levels" | "tracks", input: ListChange): Promise<Result<{ revision: number; before: CategoryLayout }>> {
  return manager(async () => {
    const kind = trackList.parse(list);
    const change = listChangeSchema.parse(input);
    if ("slug" in change && change.slug !== undefined && !(await baseItem("track", change.slug))) return { ok: false, error: "המסלול לא נמצא" };
    const { layout, revision: at } = await readLayout(kind);
    const next = applyListChange(layout, change, `c-${crypto.randomUUID().slice(0, 8)}`, kind === "levels" ? "רמה" : "קטגוריה");
    if (typeof next === "string") return { ok: false, error: next };
    const done = await divide(kind, next, at);
    return done.ok ? { ...done, before: layout } : done;
  });
}

export async function restoreList(list: "levels" | "tracks", before: CategoryLayout, at: number): Promise<Result<{ revision: number }>> {
  return manager(async () => divide(trackList.parse(list), before, revision.parse(at)));
}

/* ───────────── History ───────────── */

/** Puts back what was there before a change. That is a change too, so it can be undone as well. */
export async function undoChange(id: number): Promise<Result<{ revision: number }>> {
  return manager((userId) => undo(z.number().int().positive().parse(id), userId));
}

async function undo(id: number, userId: string): Promise<Result<{ revision: number }>> {
  const row = await readRevision(id);
  const key = row && parseKey(row.key);
  if (!row || !key) return { ok: false, error: "השינוי לא נמצא" };
  const base = await baseItem(key.kind, key.id);
  if (!base && key.field !== "created") return { ok: false, error: "הפריט כבר לא באתר" };
  if (key.field === "created" && row.before === null) return takeDown(key.id, userId);
  if (key.field === "public") {
    // the course that was published with its track, or the track that was hidden with its course
    const twin = twinOf(key.kind, key.id);
    const [last] = twin ? (await listHistory({ key: editKey(twin.kind, twin.id, "public") })).rows : [];
    if (twin && last && last.id < row.id && row.createdAt.getTime() - last.at.getTime() < 10_000 && last.after === row.after) {
      const done = await undo(last.id, userId);
      if (!done.ok) return done;
    }
    const target = typeof row.before === "boolean" ? row.before : base!.public === true;
    const partner = publicPartner(key.kind, key.id, target);
    if (partner) {
      const done = await setPublicity(partner.kind, partner.id, target, userId);
      if (!done.ok) return done;
    }
  }
  const at = key.field === "body" ? (await readEdit(row.key))?.revision : (await readEdits()).edits.get(row.key)?.revision;
  const ofDraft = row.action === "draft" || row.action === "discard";
  const change: EditChange =
    row.before === null
      ? { action: ofDraft ? "discard" : "reset" }
      : { action: ofDraft ? "draft" : "publish", value: row.before, base: row.beforeBase ?? base?.[key.field] ?? null };
  return write(row.key, change, at ?? 0, userId);
}

/** Undoes the last change of a field, for the "ביטול" button right after a save. */
export async function undoLast(key: string, at: number): Promise<Result<{ revision: number }>> {
  return manager(async (userId) => {
    const [last] = (await listHistory({ key: z.string().max(300).parse(key) })).rows;
    if (!last || (await readEdit(key))?.revision !== at) return STALE;
    return undo(last.id, userId);
  });
}

/* ───────────── New articles ───────────── */

const newArticle = z.object({
  title: articleMetaSchema.shape.title,
  summary: articleMetaSchema.shape.summary,
  category: articleMetaSchema.shape.category,
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "הכתובת יכולה להכיל רק אותיות באנגלית, ספרות ומקפים").max(80, "הכתובת ארוכה מדי"),
});

/** Opens a new article, hidden from visitors until it is published. */
export async function createArticle(input: { title: string; summary: string; slug: string; category: string }): Promise<Result<{ href: string }>> {
  return manager(async (userId) => {
    const { slug, ...meta } = newArticle.parse(input);
    if (await baseItem("article", slug)) return { ok: false, error: "כבר יש מאמר בכתובת הזאת. צריך לבחור כתובת אחרת." };
    const key = editKey("article", slug, "created");
    // what is left of an older article at the same address stays in the history only
    for (const field of FIELDS.article) {
      const old = editKey("article", slug, field);
      const row = await readEdit(old);
      if (field === "created" || !row) continue;
      if (row.draft !== null) await writeEdit(old, { action: "discard" }, row.revision, userId);
      if (row.value !== null) await writeEdit(old, { action: "reset" }, row.revision + (row.draft === null ? 0 : 1), userId);
    }
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
    const value = articleMetaSchema.parse({ ...meta, date, author: "צוות Electricademy", writer: userId });
    const saved = await write(key, { action: "publish", value, base: null }, (await readEdits()).edits.get(key)?.revision ?? 0, userId);
    if (!saved.ok) return saved;
    return { ok: true, href: `/articles/${slug}?edit=1` };
  });
}

/** Removes an article that was created on the site. Its text stays in the history and can be brought back. */
export async function removeArticle(slug: string): Promise<Result<{ revision: number }>> {
  return manager((userId) => takeDown(z.string().max(100).parse(slug), userId));
}

async function takeDown(slug: string, userId: string): Promise<Result<{ revision: number }>> {
  const key = editKey("article", slug, "created");
  const edit = (await readEdits()).edits.get(key);
  if (!edit?.value) return { ok: false, error: "אפשר למחוק רק מאמר שנוצר באתר" };
  // back to hidden, so that an article brought back is not suddenly public
  await setPublicity("article", slug, false, userId);
  return write(key, { action: "reset" }, edit.revision, userId);
}

/* ───────────── What the owner is shown ───────────── */

const cookie = { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" } as const;

export async function setViewMode(mode: string | null): Promise<void> {
  if (!(await canManage())) return;
  const jar = await cookies();
  const chosen = viewMode(mode ?? undefined);
  if (chosen) jar.set(VIEW_COOKIE, chosen, cookie);
  else jar.delete(VIEW_COOKIE);
  refreshSite();
}

/* ───────────── Notes for Claude ───────────── */

const noteInput = z.object({
  path: z.string().regex(/^\/[^\s]*$/).max(300),
  excerpt: z.string().max(4000).nullable(),
  note: z.string().trim().min(3, "ההערה קצרה מדי").max(4000, "ההערה ארוכה מדי"),
});

export async function sendNote(input: { path: string; excerpt: string | null; note: string }): Promise<Result> {
  return manager<object>(async () => {
    await getDb().insert(contentRequests).values(noteInput.parse(input));
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

export async function setNoteStatus(id: number, status: "open" | "closed"): Promise<Result> {
  return manager<object>(async () => {
    await getDb()
      .update(contentRequests)
      .set({ status: z.enum(["open", "closed"]).parse(status), updatedAt: new Date() })
      .where(eq(contentRequests.id, z.number().int().parse(id)));
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

/* ───────────── People ───────────── */

export async function setPro(email: string, on: boolean): Promise<Result> {
  return manager<object>(async () => {
    const address = z.email().parse(email);
    const done = on ? await givePro(getDb(), address) : await revokePro(getDb(), address);
    if (done === "no-account" || done === null) return { ok: false, error: "אין חשבון עם הכתובת הזאת" };
    if (done === 0) return { ok: false, error: "המנוי הזה לא ניתן ידנית, ולכן אי אפשר לבטל אותו מכאן." };
    revalidatePath("/admin/users");
    return { ok: true };
  });
}

/* ───────────── Media library ───────────── */

const mediaId = z.uuid();

export async function getLibrary(): Promise<Result<{ items: MediaItem[]; site: SitePicture[] }>> {
  return manager(async () => ({ ok: true, items: await listMedia(), site: await listSitePictures() }));
}

export async function getMediaUsage(id: string): Promise<Result<{ used: { title: string; href: string }[] }>> {
  return manager(async () => ({ ok: true, used: await mediaUsage(mediaId.parse(id)) }));
}

export async function describeMedia(id: string, name: string, alt: string): Promise<Result> {
  return manager<object>(async () => {
    await setMediaAlt(mediaId.parse(id), z.string().trim().max(500).parse(alt), z.string().trim().min(1, "לקובץ צריך שם").max(120).parse(name));
    return { ok: true };
  });
}

/** Deletes a file for good, unless a page still holds it. */
export async function deleteMedia(id: string): Promise<Result> {
  return manager<object>(async () => {
    const blocked = await removeMedia(mediaId.parse(id));
    if (blocked) return { ok: false, error: `אי אפשר למחוק: הקובץ מופיע ב: ${blocked.used.map((u) => u.title).join(", ")}` };
    return { ok: true };
  });
}
