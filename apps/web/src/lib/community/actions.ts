"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, gt, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { can } from "@electricademy/auth";
import { communityLog, notifications, posts, profilePictures, reports, threadMembers, threads, users, votes } from "@electricademy/db";
import { COMMUNITY_TAGS } from "../labels";
import { canManage, getCurrentAccess, getSignedInUser, getViewMode } from "../session";
import { canViewLesson } from "../visibility";
import { CommunityError, readDoc } from "./doc";
import { APPEAL_DAYS, APPEALABLE, REPORT_REASONS, type LogKind } from "./labels";
import { sniff } from "../mediaTypes";
import { NEWS_KINDS, type NewsKind } from "../news";
import { syncHelpXp } from "./helpXp";
import { checkName } from "./names";
import { BIO_MAX, PICTURE_MAX } from "./profile";
import { decisionView, findPeople, findSimilar } from "./store";
import { atomic, attempt, db } from "./tx";
import { checkEditPace, checkMessage, checkPace, follow, log, notifyOfMessage, readTarget, targetIds, undo } from "./write";

/**
 * What members do in the community. Each function is reachable by a direct POST, so each one checks by itself who is
 * asking (`member`) and what was sent. What managers do is in ./manage.
 */

export type Answer<T = object> = ({ ok: true } & T) | { ok: false; error: string; reason?: "signed-out" | "name" };

interface Me {
  id: string;
  manages: boolean;
  displayName: string | null;
}

async function member<T extends object = object>(needs: "read" | "write" | "look", run: (me: Me) => Promise<Answer<T>>): Promise<Answer<T>> {
  try {
    const user = await getSignedInUser();
    if (!user) return { ok: false, reason: "signed-out", error: "צריך להתחבר שוב. הטקסט שכתבתם נשמר כאן." };
    if (await getViewMode()) return { ok: false, error: "בתצוגת מבקר שום דבר לא נשמר." };
    const [row] = await db().select({ displayName: users.displayName, suspendedUntil: users.suspendedUntil }).from(users).where(eq(users.id, user.id)).limit(1);
    if (!row) return { ok: false, reason: "signed-out", error: "צריך להתחבר שוב. הטקסט שכתבתם נשמר כאן." };
    if (needs !== "read") {
      if (!can(await getCurrentAccess(), "community.post")) return { ok: false, error: "אין הרשאה לכתוב בקהילה." };
      if (row.suspendedUntil && row.suspendedUntil > new Date()) return { ok: false, error: "הכתיבה בקהילה הושעתה. הפרטים נמצאים בהתראות." };
    }
    const me = { id: user.id, manages: await canManage(), displayName: row.displayName };
    // a search changes nothing, and does not need a transaction on every letter
    return await (needs === "look" ? run(me) : atomic(() => run(me)));
  } catch (error) {
    if (error instanceof CommunityError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "קלט לא תקין" };
    console.error("[community] action failed", error);
    return { ok: false, error: "משהו השתבש, ולא נשמר דבר. הטקסט נשאר כאן, ואפשר לנסות שוב." };
  }
}

const id = z.number().int().positive().max(2_147_483_647);
const target = z.object({ type: z.enum(["thread", "post"]), id });
const refresh = (threadId: number) => {
  revalidatePath("/community");
  revalidatePath(`/community/${threadId}`);
};

/* ───────────── Name ───────────── */

async function saveName(me: Me, typed: string): Promise<string | null> {
  const checked = checkName(typed, me.manages);
  if ("error" in checked) return checked.error;
  if (checked.name === me.displayName) return null;
  try {
    await attempt(() => db().update(users).set({ displayName: checked.name }).where(eq(users.id, me.id)));
    return null;
  } catch (error) {
    const code = (error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") return "השם הזה כבר תפוס. נסו להוסיף אות או מספר.";
    throw error;
  }
}

/** The public profile: the name, a few words and a picture. An empty name leaves an account without a profile as it is. */
export async function saveProfile(form: FormData): Promise<Answer<{ id: string }>> {
  return member<{ id: string }>("write", async (me) => {
    const bio = z.string().transform((s) => s.normalize("NFC").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()).pipe(z.string().max(BIO_MAX, `הטקסט ארוך מדי. אפשר עד ${BIO_MAX} תווים.`)).parse(form.get("bio"));
    const file = form.get("picture");
    let picture: { mime: string; bytes: Buffer } | null = null;
    if (file instanceof Blob && file.size > 0) {
      if (file.size > PICTURE_MAX) return { ok: false, error: "התמונה גדולה מדי." };
      const bytes = Buffer.from(await file.arrayBuffer());
      const type = sniff(bytes);
      if (!type?.mime.startsWith("image/")) return { ok: false, error: "הקובץ הזה לא תמונה. אפשר לבחור JPG, PNG או WebP." };
      picture = { mime: type.mime, bytes };
    }
    const problem = await saveName(me, z.string().max(200).parse(form.get("name")));
    if (problem) return { ok: false, reason: "name", error: problem };
    const pictureId = picture ? crypto.randomUUID() : null;
    if (picture || form.get("remove") === "1") await db().delete(profilePictures).where(eq(profilePictures.userId, me.id));
    if (picture) await db().insert(profilePictures).values({ id: pictureId!, userId: me.id, ...picture });
    await db().update(users).set({ bio: bio || null, ...((picture || form.get("remove") === "1") && { picture: pictureId }) }).where(eq(users.id, me.id));
    // the name and the picture are beside everything the member wrote
    revalidatePath("/", "layout");
    return { ok: true, id: me.id };
  });
}

/* ───────────── Writing ───────────── */

const title = z.string().trim().min(5, "הכותרת קצרה מדי. כתבו לפחות 5 תווים.").max(200, "הכותרת ארוכה מדי.");
const newThread = z.object({ title, tag: z.enum(Object.keys(COMMUNITY_TAGS) as [string, ...string[]], "בחרו נושא"), doc: z.unknown(), lessonPath: z.string().max(300).optional() });

export async function createThread(input: z.input<typeof newThread>): Promise<Answer<{ id: number }>> {
  const asked = newThread.shape.lessonPath.safeParse(input?.lessonPath).data;
  const lessonPath = asked && (await canViewLesson(asked).catch(() => false)) ? asked : null;
  return member<{ id: number }>("write", async (me) => {
    const p = newThread.parse(input);
    const message = await checkMessage(p.doc, null, null, 10);
    if (!me.manages) await checkPace(me.id, message, "thread");
    const [thread] = await db().insert(threads).values({ title: p.title, tag: p.tag, body: message.text, doc: message.doc, lessonPath, authorId: me.id }).returning({ id: threads.id });
    await follow(me.id, thread!.id);
    await notifyOfMessage({ threadId: thread!.id, postId: null, actorId: me.id, ...message, isNewThread: true });
    refresh(thread!.id);
    return { ok: true, id: thread!.id };
  });
}

const newReply = z.object({ threadId: id, doc: z.unknown() });

export async function createReply(input: z.input<typeof newReply>): Promise<Answer<{ id: number }>> {
  return member<{ id: number }>("write", async (me) => {
    const p = newReply.parse(input);
    const [thread] = await db().select({ hiddenAt: threads.hiddenAt, lockedAt: threads.lockedAt }).from(threads).where(eq(threads.id, p.threadId)).limit(1);
    if (!thread || (thread.hiddenAt && !me.manages)) return { ok: false, error: "הדיון לא נמצא." };
    if (thread.lockedAt && !me.manages) return { ok: false, error: "הדיון נעול לתגובות חדשות." };
    const message = await checkMessage(p.doc, p.threadId);
    if (!me.manages) await checkPace(me.id, message, "reply");
    const [post] = await db().insert(posts).values({ threadId: p.threadId, authorId: me.id, body: message.text, doc: message.doc }).returning({ id: posts.id });
    await db().update(threads).set({ lastActivityAt: new Date() }).where(eq(threads.id, p.threadId));
    await follow(me.id, p.threadId, true, post!.id);
    await notifyOfMessage({ threadId: p.threadId, postId: post!.id, actorId: me.id, ...message });
    refresh(p.threadId);
    return { ok: true, id: post!.id };
  });
}

/** For a few minutes a typing mistake is corrected without a mark, as long as nobody has answered. */
const QUIET_MS = 5 * 60_000;

const ownEdit = z.object({ target, doc: z.unknown(), was: z.string().max(20_000), title: title.optional() });

export async function editOwn(input: z.input<typeof ownEdit>): Promise<Answer> {
  return member<object>("write", async (me) => {
    const p = ownEdit.parse(input);
    const m = await readTarget(p.target);
    if (!m || m.authorId !== me.id || m.deletedAt) return { ok: false, error: "ההודעה לא נמצאה." };
    if (m.hiddenAt || (m.thread.hiddenAt && !me.manages)) return { ok: false, error: "ההודעה הוסתרה, ולכן אי אפשר לערוך אותה. אפשר לערער על ההחלטה." };
    if (m.body !== p.was) return { ok: false, error: "ההודעה השתנתה בינתיים במקום אחר. העתיקו את מה שכתבתם, רעננו את העמוד ונסו שוב." };
    const about = targetIds(p.target, m.threadId);
    const [byManager] = await db()
      .select({ reason: communityLog.reason })
      .from(communityLog)
      .where(and(eq(communityLog.kind, "edit"), eq(communityLog.threadId, about.threadId), about.postId === null ? isNull(communityLog.postId) : eq(communityLog.postId, about.postId), isNull(communityLog.undoneAt)))
      .limit(1);
    if (byManager && byManager.reason !== "technical" && !me.manages) return { ok: false, error: "מנהל האתר ערך את ההודעה הזאת. כדי לשנות אותה אפשר לערער, או לכתוב תגובה חדשה." };
    const message = await checkMessage(p.doc, m.threadId, readDoc(m), p.target.type === "thread" ? 10 : 2);
    if (!me.manages) await checkEditPace(me.id, message.doc);
    const answered = await db().$count(posts, and(eq(posts.threadId, m.threadId), gt(posts.id, about.postId ?? 0), isNull(posts.deletedAt)));
    const reported = await db().$count(reports, and(eq(reports.targetType, p.target.type), eq(reports.targetId, p.target.id)));
    const quiet = !m.editedAt && !answered && !reported && Date.now() - m.createdAt.getTime() < QUIET_MS;
    const next = { body: message.text, doc: message.doc, editedAt: quiet ? null : new Date() };
    if (p.target.type === "thread") {
      const newTitle = p.title ?? m.thread.title;
      const [renamed] = await db().select({ id: communityLog.id }).from(communityLog).where(and(eq(communityLog.kind, "retitle"), eq(communityLog.threadId, m.threadId), isNull(communityLog.undoneAt))).limit(1);
      if (renamed && newTitle !== m.thread.title && !me.manages) return { ok: false, error: "מנהל האתר שינה את הכותרת, ולכן אי אפשר לשנות אותה." };
      await db().update(threads).set({ ...next, title: newTitle }).where(eq(threads.id, p.target.id));
    } else await db().update(posts).set(next).where(eq(posts.id, p.target.id));
    // every version is kept for the managers, so that a report meets the text that was reported
    await log({ kind: "self-edit", actorId: me.id, subjectId: me.id, ...about, before: { body: m.body, doc: m.doc } });
    refresh(m.threadId);
    return { ok: true };
  });
}

export async function deleteOwn(input: z.input<typeof target>): Promise<Answer<{ gone: boolean }>> {
  return member("read", async (me) => {
    const t = target.parse(input);
    const m = await readTarget(t);
    if (!m || m.authorId !== me.id || m.deletedAt) throw new CommunityError("ההודעה לא נמצאה.");
    const about = targetIds(t, m.threadId);
    const reported = await db().$count(reports, and(eq(reports.targetType, t.type), eq(reports.targetId, t.id), eq(reports.resolved, false)));
    // kept only while someone still has to look at it
    const before = reported || m.hiddenAt ? { body: m.body, doc: m.doc } : null;
    const gone = { body: "", doc: null, deletedAt: new Date() };
    const alone = t.type === "thread" && (await db().$count(posts, and(eq(posts.threadId, t.id), isNull(posts.deletedAt)))) === 0;
    if (t.type === "thread") await db().update(threads).set({ ...gone, ...(alone && { title: "דיון שנמחק" }) }).where(eq(threads.id, t.id));
    else {
      await db().update(posts).set(gone).where(eq(posts.id, t.id));
      await db().update(threads).set({ acceptedPostId: null, acceptedByManager: false }).where(and(eq(threads.id, m.threadId), eq(threads.acceptedPostId, t.id)));
      await syncHelpXp(m.threadId);
    }
    if (!before)
      await db().delete(communityLog).where(and(eq(communityLog.kind, "self-edit"), eq(communityLog.threadId, about.threadId), about.postId === null ? isNull(communityLog.postId) : eq(communityLog.postId, about.postId)));
    await log({ kind: "self-delete", actorId: me.id, subjectId: me.id, ...about, before });
    refresh(m.threadId);
    return { ok: true, gone: alone };
  });
}

/* ───────────── Reacting ───────────── */

/** A message that this member may see and react to. */
async function shown(me: Me, input: z.input<typeof target>) {
  const t = target.parse(input);
  const m = await readTarget(t);
  if (!m || m.deletedAt || m.hiddenAt || (m.thread.hiddenAt && !me.manages)) throw new CommunityError("ההודעה לא נמצאה.");
  return { t, m };
}

export async function toggleThanks(input: z.input<typeof target>, on: boolean): Promise<Answer> {
  return member<object>("write", async (me) => {
    const { t, m } = await shown(me, input);
    if (m.authorId === me.id) return { ok: false, error: "אי אפשר להודות לעצמך." };
    const key = { userId: me.id, targetType: t.type, targetId: t.id };
    if (on) await db().insert(votes).values({ ...key, value: 1 }).onConflictDoNothing();
    else await db().delete(votes).where(and(eq(votes.userId, me.id), eq(votes.targetType, t.type), eq(votes.targetId, t.id)));
    refresh(m.threadId);
    return { ok: true };
  });
}

/** The asker, or a manager, marks the reply that helped, or takes the mark off. */
export async function acceptAnswer(threadId: number, postId: number, on: boolean): Promise<Answer> {
  return member<object>("write", async (me) => {
    const { m } = await shown(me, { type: "post", id: postId });
    if (m.threadId !== threadId || (m.thread.authorId !== me.id && !me.manages)) return { ok: false, error: "רק מי שפתח את הדיון יכול לסמן את התשובה שעזרה." };
    // already so, or another reply was marked since the page was opened
    if ((m.thread.acceptedPostId === postId) === z.boolean().parse(on)) return { ok: true };
    const byManager = m.thread.authorId !== me.id;
    await db().update(threads).set({ acceptedPostId: on ? postId : null, acceptedByManager: on && byManager }).where(eq(threads.id, threadId));
    await syncHelpXp(threadId);
    const about = { threadId, postId };
    if (!on) await undo(["accept"], about);
    const logId = await log({ kind: on ? "accept" : "unaccept", actorId: me.id, subjectId: m.authorId, ...about });
    if (on && m.authorId !== me.id) await db().insert(notifications).values({ userId: m.authorId, kind: "accepted", ...about, actorId: me.id, logId });
    refresh(threadId);
    return { ok: true };
  });
}

const report = z.object({ target, reason: z.enum(Object.keys(REPORT_REASONS) as [keyof typeof REPORT_REASONS], "בחרו סיבה"), detail: z.string().trim().max(1_000).optional() });

export async function reportMessage(input: z.input<typeof report>): Promise<Answer> {
  return member<object>("write", async (me) => {
    const p = report.parse(input);
    if (p.reason === "other" && !p.detail) return { ok: false, error: "כתבו בכמה מילים מה הבעיה." };
    const { m } = await shown(me, p.target);
    if (m.authorId === me.id) return { ok: false, error: "אי אפשר לדווח על הודעה שלך. אפשר לערוך או למחוק אותה." };
    const [today] = await db().select({ n: count() }).from(reports).where(and(eq(reports.reporterId, me.id), gte(reports.createdAt, new Date(Date.now() - 86_400_000))));
    if (today!.n >= 10) return { ok: false, error: "הגעתם למספר הדיווחים המרבי ליום." };
    await db().insert(reports).values({ reporterId: me.id, targetType: p.target.type, targetId: p.target.id, reason: p.reason, detail: p.detail || null }).onConflictDoNothing();
    refresh(m.threadId);
    return { ok: true };
  });
}

/* ───────────── Reading ───────────── */

export async function markRead(threadId: number, lastId: number): Promise<Answer> {
  return member<object>("read", async (me) => {
    const [thread, last] = [id.parse(threadId), z.number().int().min(0).parse(lastId)];
    const [found] = await db().select({ hiddenAt: threads.hiddenAt, authorId: threads.authorId }).from(threads).where(eq(threads.id, thread)).limit(1);
    if (!found || (found.hiddenAt && !me.manages && found.authorId !== me.id)) return { ok: false, error: "הדיון לא נמצא." };
    await db()
      .insert(threadMembers)
      .values({ userId: me.id, threadId: thread, lastReadPostId: last })
      .onConflictDoUpdate({ target: [threadMembers.userId, threadMembers.threadId], set: { lastReadPostId: sql`greatest(${threadMembers.lastReadPostId}, ${last})` } });
    await db().update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), eq(notifications.threadId, thread), isNull(notifications.readAt)));
    return { ok: true };
  });
}

export async function markAllRead(): Promise<Answer> {
  return member<object>("read", async (me) => {
    await db().update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
    revalidatePath("/notifications");
    return { ok: true };
  });
}

/** For a notification that no visit to a discussion marks as read. */
export async function markNoticeRead(noticeId: number): Promise<Answer> {
  return member<object>("look", async (me) => {
    await db().update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, id.parse(noticeId)), eq(notifications.userId, me.id), isNull(notifications.readAt)));
    return { ok: true };
  });
}

/** Turns one kind of news off or on, for the notifications from now on. */
export async function setNews(kind: NewsKind, on: boolean): Promise<Answer> {
  return member<object>("read", async (me) => {
    const k = JSON.stringify([z.enum(NEWS_KINDS).parse(kind)]);
    const without = sql`${users.mutedNews} - ${JSON.parse(k)[0]}::text`;
    await db().update(users).set({ mutedNews: z.boolean().parse(on) ? without : sql`(${without}) || ${k}::jsonb` }).where(eq(users.id, me.id));
    revalidatePath("/notifications");
    return { ok: true };
  });
}

export async function setFollowing(threadId: number, on: boolean): Promise<Answer> {
  return member<object>("read", async (me) => {
    const [found] = await db().select({ id: threads.id, hiddenAt: threads.hiddenAt }).from(threads).where(eq(threads.id, id.parse(threadId))).limit(1);
    // a discussion can always be left
    if (!found || (found.hiddenAt && on && !me.manages)) return { ok: false, error: "הדיון לא נמצא." };
    await follow(me.id, found.id, z.boolean().parse(on));
    revalidatePath(`/community/${found.id}`);
    return { ok: true };
  });
}

export async function searchPeople(query: string, threadId: number | null): Promise<Answer<{ people: { id: string; name: string; here: boolean; manager: boolean }[] }>> {
  return member("look", async (me) => ({ ok: true, people: await findPeople(z.string().max(40).parse(query).trim(), id.nullable().parse(threadId), me.id) }));
}

export async function similarThreads(typed: string): Promise<{ id: number; title: string; replies: number }[]> {
  return findSimilar(z.string().max(200).catch("").parse(typed)).catch(() => []);
}

/* ───────────── Appeals ───────────── */

export async function appeal(logId: number, text: string): Promise<Answer> {
  return member<object>("read", async (me) => {
    const words = z.string().trim().min(5, "כתבו בכמה מילים למה ההחלטה לא נכונה.").max(1_000, "אפשר עד 1,000 תווים.").parse(text);
    const [row] = await db().select().from(communityLog).where(and(eq(communityLog.id, id.parse(logId)), eq(communityLog.subjectId, me.id))).limit(1);
    if (!row || !APPEALABLE.includes(row.kind as LogKind)) return { ok: false, error: "ההחלטה לא נמצאה." };
    if (!decisionView(row)!.canAppeal) return { ok: false, error: `אפשר לערער פעם אחת, ובתוך ${APPEAL_DAYS} ימים.` };
    await db().update(communityLog).set({ appeal: words, appealedAt: new Date() }).where(and(eq(communityLog.id, row.id), isNull(communityLog.appeal)));
    if (row.threadId) refresh(row.threadId);
    revalidatePath("/notifications");
    return { ok: true };
  });
}
