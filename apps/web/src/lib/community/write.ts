import "server-only";
import { and, count, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { communityLog, notifications, posts, reports, threadMembers, threads, users } from "@electricademy/db";
import { cleanDoc, CommunityError, docText, linksOf, MAX_MENTIONS, MAX_QUOTES, mentionsOf, quotesOf, type MessageDoc } from "./doc";
import type { LogKind, NoticeKind, Reason } from "./labels";
import { peopleByIds, quoteSource } from "./store";
import { db } from "./tx";

/** The pieces that the members' and the managers' actions share. */

export interface Checked {
  doc: MessageDoc;
  text: string;
  mentioned: string[];
  quoted: string[];
}

/**
 * Turns what the editor sent into what may be saved: only known pieces, mentions of people who are here under the name
 * they use, and quotes whose words are really in the quoted message. `kept` are quotes that were in the message before
 * an edit: they stay as they were even when their source has changed since.
 */
export async function checkMessage(raw: unknown, threadId: number | null, kept: MessageDoc | null = null, minimum = 2): Promise<Checked> {
  const doc = cleanDoc(raw);
  const text = docText(doc);
  const quoted: string[] = [];
  const quotes = quotesOf(doc);
  if (quotes.length > MAX_QUOTES) throw new CommunityError(`אפשר לצטט עד ${MAX_QUOTES} קטעים בהודעה.`);
  const before = kept ? quotesOf(kept) : [];
  for (const q of quotes) {
    // the editor gets no words for a quote that is not shown any more; what was there stays
    const old = before.find((k) => k.attrs.post === q.attrs.post && (q.attrs.text ? k.attrs.text === q.attrs.text : !quotes.some((x) => x.attrs.text === k.attrs.text)));
    if (old && !q.attrs.text) before.splice(before.indexOf(old), 1);
    if (old) q.attrs.text = old.attrs.text;
    const source = threadId === null || !q.attrs.text ? null : await quoteSource(threadId, q.attrs.post, q.attrs.text);
    if (source) {
      q.attrs.name = source.name;
      quoted.push(source.authorId);
    } else if (old) q.attrs.name = old.attrs.name;
    else throw new CommunityError("ההודעה שציטטתם השתנתה בינתיים. מחקו את הציטוט ונסו שוב.");
  }
  if (text.length < minimum) throw new CommunityError(quoted.length ? "כתבו משהו משלכם מתחת לציטוט." : "ההודעה קצרה מדי.");

  const ids = mentionsOf(doc);
  if (ids.length > MAX_MENTIONS) throw new CommunityError(`אפשר לתייג עד ${MAX_MENTIONS} אנשים בהודעה.`);
  const known = new Set(kept ? mentionsOf(kept) : []);
  const people = new Map((await peopleByIds(ids)).map((p) => [p.id, p.name]));
  const fix = (n: { type?: string; text?: string; attrs?: { id?: string; label?: string }; content?: unknown[] }) => {
    if (n.type === "mention" && n.attrs) {
      const name = people.get(n.attrs.id ?? "");
      if (name) n.attrs.label = name;
      else if (!known.has(n.attrs.id ?? "")) {
        // nobody who can be mentioned: only words
        Object.assign(n, { type: "text", text: `@${n.attrs.label}` });
        delete n.attrs;
      }
    }
    n.content?.forEach((c) => fix(c as typeof n));
  };
  fix(doc as Parameters<typeof fix>[0]);
  return { doc, text: docText(doc), mentioned: [...people.keys()], quoted };
}

const since = (ms: number) => new Date(Date.now() - ms);
const hour = 3_600_000;
/** One at a time for each person, so that many requests at once do not all find room. */
const takeTurn = (userId: string) => db().execute(sql`select pg_advisory_xact_lock(hashtext(${`community:${userId}`}))`);

async function checkLinks(userId: string, doc: MessageDoc): Promise<boolean> {
  const [person] = await db().select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  const isNew = !person || person.createdAt > since(24 * hour);
  if (isNew && linksOf(doc).length > 2) throw new CommunityError("ביום הראשון אפשר להוסיף עד שני קישורים להודעה.");
  return isNew;
}

export async function checkEditPace(userId: string, doc: MessageDoc) {
  await takeTurn(userId);
  await checkLinks(userId, doc);
  if ((await db().$count(communityLog, and(eq(communityLog.actorId, userId), eq(communityLog.kind, "self-edit"), gt(communityLog.createdAt, since(10 * 60_000))))) >= 20)
    throw new CommunityError("ערכתם הרבה בזמן קצר. אפשר להמשיך בעוד כמה דקות.");
}

/** How much one person may write. A real conversation does not reach these. */
export async function checkPace(userId: string, checked: Checked, kind: "thread" | "reply") {
  await takeTurn(userId);
  const isNew = await checkLinks(userId, checked.doc);
  const [[burst], [day], [opened], [same]] = await Promise.all([
    db().select({ n: count() }).from(posts).where(and(eq(posts.authorId, userId), gt(posts.createdAt, since(10 * 60_000)))),
    db().select({ n: count() }).from(posts).where(and(eq(posts.authorId, userId), gt(posts.createdAt, since(24 * hour)))),
    db().select({ n: count() }).from(threads).where(and(eq(threads.authorId, userId), gt(threads.createdAt, since(24 * hour)))),
    db().select({ id: posts.id }).from(posts).where(and(eq(posts.authorId, userId), eq(posts.body, checked.text), isNull(posts.deletedAt), gt(posts.createdAt, since(10 * 60_000)))).limit(1),
  ]);
  if (kind === "reply" && burst!.n >= 10) throw new CommunityError("כתבתם הרבה בזמן קצר. אפשר להמשיך בעוד כמה דקות.");
  if (kind === "reply" && day!.n >= (isNew ? 20 : 100)) throw new CommunityError("הגעתם למספר התגובות המרבי ליום. אפשר להמשיך מחר.");
  if (kind === "thread" && opened!.n >= (isNew ? 3 : 10)) throw new CommunityError("הגעתם למספר הדיונים החדשים המרבי ליום. אפשר להמשיך מחר.");
  if (kind === "reply" && same && checked.text.length > 20) throw new CommunityError("כבר פרסמתם את ההודעה הזאת.");
}

export async function follow(userId: string, threadId: number, following = true, read?: number) {
  await db()
    .insert(threadMembers)
    .values({ userId, threadId, following, lastReadPostId: read ?? 0 })
    .onConflictDoUpdate({
      target: [threadMembers.userId, threadMembers.threadId],
      set: { following, ...(read !== undefined && { lastReadPostId: sql`greatest(${threadMembers.lastReadPostId}, ${read})` }) },
    });
}

interface About {
  threadId?: number | null;
  postId?: number | null;
  logId?: number;
  feedbackId?: number;
  actorId?: string;
}
export async function notify(userIds: string[], kind: NoticeKind, about: About) {
  const to = [...new Set(userIds)].filter((id) => id !== about.actorId);
  if (to.length) await db().insert(notifications).values(to.map((userId) => ({ userId, kind, ...about })));
}

/** One message, one notification for each person: a mention first, then a quote, then a discussion they follow. */
export async function notifyOfMessage(m: { threadId: number; postId: number | null; actorId: string; mentioned: string[]; quoted: string[]; isNewThread?: boolean }) {
  const about = { threadId: m.threadId, postId: m.postId, actorId: m.actorId };
  await notify(m.mentioned, "mention", about);
  const quoted = m.quoted.filter((id) => !m.mentioned.includes(id));
  await notify(quoted, "reply", about);
  const told = new Set([m.actorId, ...m.mentioned, ...quoted]);
  if (m.isNewThread) {
    const managers = await db().select({ id: users.id }).from(users).where(eq(users.role, "admin"));
    return notify(managers.map((u) => u.id).filter((id) => !told.has(id)), "new-thread", about);
  }
  const followers = (await db().select({ id: threadMembers.userId }).from(threadMembers).where(and(eq(threadMembers.threadId, m.threadId), eq(threadMembers.following, true)))).map((f) => f.id).filter((id) => !told.has(id));
  if (!followers.length) return;
  // several replies are one notification, which leads to the first of them
  const merged = await db()
    .update(notifications)
    .set({ count: sql`${notifications.count} + 1`, createdAt: new Date() })
    .where(and(inArray(notifications.userId, followers), eq(notifications.threadId, m.threadId), eq(notifications.kind, "thread"), isNull(notifications.readAt)))
    .returning({ userId: notifications.userId });
  const done = new Set(merged.map((r) => r.userId));
  await notify(followers.filter((id) => !done.has(id)), "thread", about);
}

export interface Target {
  type: "thread" | "post";
  id: number;
}
export const targetIds = (t: Target, threadId: number) => ({ threadId, postId: t.type === "post" ? t.id : null });

/** The message behind a target, whatever its state, kept for this action until it ends. The caller checks who is asking. */
export async function readTarget(t: Target) {
  if (t.type === "thread") {
    const [row] = await db().select().from(threads).where(eq(threads.id, t.id)).limit(1).for("no key update");
    return row ? { ...row, threadId: row.id, thread: row } : null;
  }
  const [row] = await db().select({ p: posts, t: threads }).from(posts).innerJoin(threads, eq(threads.id, posts.threadId)).where(eq(posts.id, t.id)).limit(1).for("no key update", { of: posts });
  return row ? { ...row.p, thread: row.t } : null;
}

export async function log(entry: { kind: LogKind; actorId: string; subjectId?: string | null; threadId?: number | null; postId?: number | null; reason?: Reason | null; note?: string | null; before?: unknown; after?: unknown }): Promise<number> {
  const [row] = await db().insert(communityLog).values(entry).returning({ id: communityLog.id });
  return row!.id;
}

/** The earlier decisions of these kinds about a message no longer hold. */
export async function undo(kinds: LogKind[], about: { threadId: number; postId: number | null }) {
  await db()
    .update(communityLog)
    .set({ undoneAt: new Date() })
    .where(and(inArray(communityLog.kind, kinds), eq(communityLog.threadId, about.threadId), about.postId === null ? isNull(communityLog.postId) : eq(communityLog.postId, about.postId), isNull(communityLog.undoneAt)));
}

/** Closes the open reports of a message and tells the people who reported it. */
export async function closeReports(t: Target, about: { threadId: number; postId: number | null }, handled: boolean) {
  const closed = await db()
    .update(reports)
    .set({ resolved: true })
    .where(and(eq(reports.targetType, t.type), eq(reports.targetId, t.id), eq(reports.resolved, false)))
    .returning({ reporterId: reports.reporterId });
  await notify(closed.map((r) => r.reporterId), handled ? "report-handled" : "report-kept", about);
  return closed.length;
}

