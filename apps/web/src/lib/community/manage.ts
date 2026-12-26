"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { communityLog, posts, profilePictures, threads, users } from "@electricademy/db";
import type { Result } from "../edits/actions";
import { COMMUNITY_TAGS } from "../labels";
import { canManage, getSignedInUser } from "../session";
import { CommunityError, readDoc, type MessageDoc } from "./doc";
import { syncHelpXp } from "./helpXp";
import { EDIT_ONLY, isReason, SUSPENSIONS, type LogKind, type Reason } from "./labels";
import { atomic, db } from "./tx";
import { checkMessage, closeReports, log, notify, readTarget, targetIds, undo, type Target } from "./write";

/**
 * What managers do in the community. Every action writes to community_log, which the public notices are read from, and
 * tells the author. Each function is reachable by a direct POST, so each one checks who is asking.
 */

async function manager(run: (me: string) => Promise<Result>): Promise<Result> {
  const user = await getSignedInUser();
  if (!user || !(await canManage())) return { ok: false, reason: "signed-out", error: "צריך להתחבר שוב כמנהל." };
  try {
    const r = await atomic(() => run(user.id));
    if (r.ok) {
      revalidatePath("/community", "layout");
      revalidatePath("/admin", "layout");
    }
    return r;
  } catch (error) {
    if (error instanceof CommunityError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "קלט לא תקין" };
    console.error("[community] management action failed", error);
    return { ok: false, error: "הפעולה נכשלה, ולא השתנה דבר. אפשר לנסות שוב." };
  }
}

const id = z.number().int().positive().max(2_147_483_647);
const target = z.object({ type: z.enum(["thread", "post"]), id });
const why = z
  .object({ reason: z.custom<Reason>(isReason, "בחרו סיבה"), note: z.string().trim().max(1_000).optional() })
  .refine((w) => w.reason !== "other" || w.note, "כשהסיבה היא \"סיבה אחרת\" צריך לכתוב הסבר לכותב.");
type Why = z.input<typeof why>;

/** `text`: the action needs the text itself. A discussion whose opening was deleted goes on, and is still managed. */
async function found(input: z.input<typeof target>, text = false) {
  const t: Target = target.parse(input);
  const m = await readTarget(t);
  if (!m || (m.deletedAt && (text || t.type === "post"))) throw new CommunityError("ההודעה לא נמצאה. אולי הכותב מחק אותה.");
  return { t, m, about: targetIds(t, m.threadId) };
}

/** Writes the decision down, and tells the person it is about. */
async function decide(me: string, kind: LogKind, d: { subjectId: string; threadId: number | null; postId: number | null; why?: z.output<typeof why>; before?: unknown; after?: unknown }) {
  const logId = await log({ kind, actorId: me, subjectId: d.subjectId, threadId: d.threadId, postId: d.postId, reason: d.why?.reason, note: d.why?.note || null, before: d.before, after: d.after });
  await notify([d.subjectId], "decision", { threadId: d.threadId, postId: d.postId, logId, actorId: me });
}

/* ───────────── Messages ───────────── */

export async function hideMessage(input: z.input<typeof target>, reason: Why): Promise<Result> {
  return manager(async (me) => {
    const { t, m, about } = await found(input);
    const w = why.parse(reason);
    if (EDIT_ONLY.includes(w.reason)) return { ok: false, error: "הסיבה הזאת מתאימה לעריכה בלבד." };
    if (m.hiddenAt) return { ok: false, error: "ההודעה כבר מוסתרת." };
    const table = t.type === "thread" ? threads : posts;
    await db().update(table).set({ hiddenAt: new Date() }).where(eq(table.id, t.id));
    await syncHelpXp(m.threadId);
    await decide(me, "hide", { subjectId: m.authorId, ...about, why: w });
    await closeReports(t, about, true);
    return { ok: true };
  });
}

export async function unhideMessage(input: z.input<typeof target>): Promise<Result> {
  return manager(async (me) => {
    const { t, m, about } = await found(input);
    await unhide(me, t, m.authorId, about);
    return { ok: true };
  });
}

async function unhide(me: string, t: Target, authorId: string, about: { threadId: number; postId: number | null }) {
  const table = t.type === "thread" ? threads : posts;
  await db().update(table).set({ hiddenAt: null }).where(eq(table.id, t.id));
  await syncHelpXp(about.threadId);
  await undo(["hide"], about);
  await decide(me, "unhide", { subjectId: authorId, ...about });
}

export async function editMessage(input: z.input<typeof target>, edit: { doc: unknown; was: string }, reason: Why): Promise<Result> {
  return manager(async (me) => {
    const { t, m, about } = await found(input, true);
    const w = why.parse(reason);
    if (m.body !== edit.was) return { ok: false, error: "ההודעה השתנתה בינתיים. העתיקו את מה שכתבתם, רעננו את העמוד ונסו שוב." };
    const message = await checkMessage(edit.doc, m.threadId, readDoc(m), 1);
    const table = t.type === "thread" ? threads : posts;
    await db().update(table).set({ body: message.text, doc: message.doc }).where(eq(table.id, t.id));
    await decide(me, "edit", { subjectId: m.authorId, ...about, why: w, before: { body: m.body, doc: m.doc }, after: { body: message.text, doc: message.doc } });
    await closeReports(t, about, true);
    return { ok: true };
  });
}

/** Brings back the text from before the managers' edits. */
export async function restoreOriginal(logId: number): Promise<Result> {
  return manager(async (me) => {
    const problem = await restore(me, await readLog(logId));
    return problem ? { ok: false, error: problem } : { ok: true };
  });
}

type LogRow = typeof communityLog.$inferSelect;
async function readLog(logId: number): Promise<LogRow> {
  const [row] = await db().select().from(communityLog).where(eq(communityLog.id, id.parse(logId))).limit(1);
  if (!row) throw new CommunityError("הפעולה לא נמצאה ביומן.");
  return row;
}
const logTarget = (row: LogRow): Target => ({ type: row.postId ? "post" : "thread", id: row.postId ?? row.threadId! });

type Version = { body?: string; doc?: MessageDoc | null } | null;
const sameMessage = (about: { threadId: number | null; postId: number | null }) => and(eq(communityLog.threadId, about.threadId!), about.postId === null ? isNull(communityLog.postId) : eq(communityLog.postId, about.postId));

/** After several edits the original is what was there before the first. Returns why it cannot be brought back. */
async function restore(me: string, row: LogRow): Promise<string | null> {
  if (row.kind !== "edit") return "אין נוסח מקורי לחזור אליו.";
  const { t, m, about } = await found(logTarget(row), true);
  const edits = await db().select().from(communityLog).where(and(eq(communityLog.kind, "edit"), sameMessage(about), isNull(communityLog.undoneAt))).orderBy(asc(communityLog.id));
  const before = edits[0]?.before as Version | undefined;
  if (before?.body === undefined) return "אין נוסח מקורי לחזור אליו.";
  if ((edits.at(-1)!.after as Version)?.body !== m.body) return "הכותב ערך את ההודעה אחרי העריכה של המנהל, ולכן החזרת המקור תמחק את מה שכתב. אפשר לערוך את ההודעה.";
  const table = t.type === "thread" ? threads : posts;
  await db().update(table).set({ body: before.body, doc: before.doc ?? null }).where(eq(table.id, t.id));
  await undo(["edit"], about);
  await decide(me, "restore", { subjectId: m.authorId, ...about });
  return null;
}

/** Erases the kept original for good, for example when it holds someone's private details. The line in the log stays. */
export async function purgeOriginal(logId: number): Promise<Result> {
  return manager(async (me) => {
    const row = await readLog(logId);
    if (row.kind !== "edit") return { ok: false, error: "אין כאן נוסח מקורי למחיקה." };
    // every kept version of the message, or the text would stay in another line
    await db().update(communityLog).set({ before: null, after: null }).where(and(inArray(communityLog.kind, ["edit", "self-edit"]), sameMessage(row)));
    await log({ kind: "purge", actorId: me, subjectId: row.subjectId, threadId: row.threadId, postId: row.postId });
    return { ok: true };
  });
}

/** A safety warning above a message that stays on the site. An empty text takes it off. */
export async function warnMessage(input: z.input<typeof target>, text: string): Promise<Result> {
  return manager(async (me) => {
    const { t, m, about } = await found(input, true);
    const words = z.string().trim().max(500, "אפשר עד 500 תווים.").parse(text);
    await undo(["warn"], about);
    await decide(me, words ? "warn" : "unwarn", { subjectId: m.authorId, ...about, after: words ? { text: words } : undefined });
    if (words) await closeReports(t, about, true);
    await syncHelpXp(m.threadId);
    return { ok: true };
  });
}

/** The reports were read and the message stays as it is. */
export async function dismissReports(input: z.input<typeof target>): Promise<Result> {
  return manager(async (me) => {
    const t: Target = target.parse(input);
    const m = await readTarget(t);
    if (!m) return { ok: false, error: "ההודעה לא נמצאה." };
    const about = targetIds(t, m.threadId);
    if (await closeReports(t, about, false)) await log({ kind: "reports", actorId: me, subjectId: m.authorId, ...about });
    return { ok: true };
  });
}

/* ───────────── Discussions ───────────── */

export async function changeTitle(threadId: number, typed: string, reason?: Why): Promise<Result> {
  return manager(async (me) => {
    const { m } = await found({ type: "thread", id: threadId });
    const title = z.string().trim().min(5, "הכותרת קצרה מדי.").max(200, "הכותרת ארוכה מדי.").parse(typed);
    if (title === m.thread.title) return { ok: true };
    // on a manager's own discussion this is an author's edit
    const w = m.authorId === me ? undefined : why.parse(reason ?? {});
    await db().update(threads).set({ title }).where(eq(threads.id, threadId));
    if (w) {
      await undo(["retitle"], { threadId, postId: null });
      await decide(me, "retitle", { subjectId: m.authorId, threadId, postId: null, why: w, before: { title: m.thread.title }, after: { title } });
    }
    return { ok: true };
  });
}

export async function changeTag(threadId: number, tag: string): Promise<Result> {
  return manager(async (me) => {
    const { m } = await found({ type: "thread", id: threadId });
    if (!Object.hasOwn(COMMUNITY_TAGS, tag)) return { ok: false, error: "הנושא לא קיים." };
    if (tag === m.thread.tag) return { ok: true };
    await db().update(threads).set({ tag }).where(eq(threads.id, threadId));
    if (m.authorId !== me) {
      await undo(["retag"], { threadId, postId: null });
      await decide(me, "retag", { subjectId: m.authorId, threadId, postId: null, before: { tag: m.thread.tag }, after: { tag } });
    }
    return { ok: true };
  });
}

export async function lockThread(threadId: number, reason: Why): Promise<Result> {
  return manager(async (me) => {
    const { m } = await found({ type: "thread", id: threadId });
    const w = why.parse(reason);
    if (m.thread.lockedAt) return { ok: false, error: "הדיון כבר נעול." };
    await db().update(threads).set({ lockedAt: new Date() }).where(eq(threads.id, threadId));
    await decide(me, "lock", { subjectId: m.authorId, threadId, postId: null, why: w });
    return { ok: true };
  });
}

export async function unlockThread(threadId: number): Promise<Result> {
  return manager(async (me) => {
    const { m } = await found({ type: "thread", id: threadId });
    await unlock(me, threadId, m.authorId);
    return { ok: true };
  });
}
async function unlock(me: string, threadId: number, authorId: string) {
  await db().update(threads).set({ lockedAt: null }).where(eq(threads.id, threadId));
  await undo(["lock"], { threadId, postId: null });
  await decide(me, "unlock", { subjectId: authorId, threadId, postId: null });
}

export async function pinThread(threadId: number, on: boolean): Promise<Result> {
  return manager(async (me) => {
    const { m } = await found({ type: "thread", id: threadId });
    await db().update(threads).set({ pinnedAt: on ? new Date() : null }).where(eq(threads.id, threadId));
    await log({ kind: on ? "pin" : "unpin", actorId: me, subjectId: m.authorId, threadId });
    return { ok: true };
  });
}

/* ───────────── People ───────────── */

const DAYS = { day: 1, week: 7 } as const;

export async function suspendMember(userId: string, period: keyof typeof SUSPENSIONS, reason: Why): Promise<Result> {
  return manager(async (me) => {
    const w = why.parse(reason);
    if (EDIT_ONLY.includes(w.reason)) return { ok: false, error: "הסיבה הזאת מתאימה לעריכה בלבד." };
    const p = z.enum(Object.keys(SUSPENSIONS) as [keyof typeof SUSPENSIONS], "בחרו לכמה זמן").parse(period);
    const [person] = await db().select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
    if (!person) return { ok: false, error: "החשבון לא נמצא." };
    if (person.role === "admin") return { ok: false, error: "אי אפשר להשעות מנהל." };
    const until = p === "open" ? new Date("2999-01-01T00:00:00Z") : new Date(Date.now() + DAYS[p] * 86_400_000);
    await undoSuspensions(userId);
    await db().update(users).set({ suspendedUntil: until }).where(eq(users.id, userId));
    await decide(me, "suspend", { subjectId: userId, threadId: null, postId: null, why: w, after: { until: until.toISOString() } });
    return { ok: true };
  });
}

export async function unsuspendMember(userId: string): Promise<Result> {
  return manager(async (me) => {
    await unsuspend(me, userId);
    return { ok: true };
  });
}
async function unsuspend(me: string, userId: string) {
  await db().update(users).set({ suspendedUntil: null }).where(eq(users.id, userId));
  await undoSuspensions(userId);
  await decide(me, "unsuspend", { subjectId: userId, threadId: null, postId: null });
}
/** Takes the picture and the text off a member's public profile. The name and the messages stay. */
export async function clearProfile(userId: string, reason: Why): Promise<Result> {
  return manager(async (me) => {
    const w = why.parse(reason);
    if (EDIT_ONLY.includes(w.reason)) return { ok: false, error: "הסיבה הזאת מתאימה לעריכה בלבד." };
    const [person] = await db().select({ role: users.role, bio: users.bio, picture: users.picture }).from(users).where(eq(users.id, z.string().max(64).parse(userId))).limit(1);
    if (!person) return { ok: false, error: "החשבון לא נמצא." };
    if (person.role === "admin") return { ok: false, error: "את הפרופיל של מנהל רק הוא יכול לשנות." };
    if (!person.bio && !person.picture) return { ok: false, error: "אין בפרופיל תמונה או טקסט." };
    await db().update(users).set({ bio: null, picture: null }).where(eq(users.id, userId));
    await db().delete(profilePictures).where(eq(profilePictures.userId, userId));
    await decide(me, "clear-profile", { subjectId: userId, threadId: null, postId: null, why: w, before: { bio: person.bio } });
    revalidatePath(`/u/${userId}`);
    return { ok: true };
  });
}

async function undoSuspensions(userId: string) {
  await db().update(communityLog).set({ undoneAt: new Date() }).where(and(eq(communityLog.subjectId, userId), eq(communityLog.kind, "suspend"), isNull(communityLog.undoneAt)));
}

/** Accepting an appeal also takes the decision back. */
export async function answerAppeal(logId: number, accept: boolean, answer: string): Promise<Result> {
  return manager(async (me) => {
    const row = await readLog(logId);
    if (!row.appeal || row.appealAccepted !== null) return { ok: false, error: "על הערעור הזה כבר ענו." };
    const words = z.string().trim().max(1_000).parse(answer);
    if (!accept && !words) return { ok: false, error: "כשדוחים ערעור צריך להסביר למה." };
    if (accept && !row.undoneAt) {
      if (row.kind === "suspend") await unsuspend(me, row.subjectId!);
      // when there is no original any more, the answer is all that is left to give
      else if (row.kind === "edit") await restore(me, row);
      else {
        const { t, m, about } = await found(logTarget(row));
        if (row.kind === "hide") await unhide(me, t, m.authorId, about);
        if (row.kind === "lock") await unlock(me, about.threadId, m.authorId);
      }
    }
    await db().update(communityLog).set({ appealAccepted: accept, appealAnswer: words || null }).where(eq(communityLog.id, row.id));
    await log({ kind: "appeal", actorId: me, subjectId: row.subjectId, threadId: row.threadId, postId: row.postId, note: words || null });
    await notify([row.subjectId!], "appeal", { threadId: row.threadId, postId: row.postId, logId: row.id, actorId: me });
    return { ok: true };
  });
}
