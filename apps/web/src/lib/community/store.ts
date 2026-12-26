import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lte, ne, not, notInArray, or, sql, type SQL } from "drizzle-orm";
import { communityLog, contentFeedback, getDb, notifications, posts, reports, threadMembers, threads, users, votes } from "@electricademy/db";
import { getSignedInUser, getViewMode, getWriter } from "../session";
import { canViewLesson, seesHidden } from "../visibility";
import { NEWS_KINDS, newsNotice, type NewsKind, type NewsWords } from "../news";
import { readNews } from "../newsStore";
import type { RejectReason } from "../feedback/labels";
import { quotesOf, readDoc, saysThat, snippet, type MessageDoc } from "./doc";
import { RESERVED } from "./names";
import { db } from "./tx";
import { APPEAL_DAYS, APPEALABLE, messageHref, type Filter, type LogKind, type NoticeKind, type Reason, type ReportReason } from "./labels";

/** Reading the community. What the visitor may not see is left out here, never in the page. */

export const PAGE = 30;
export const REPLIES_PAGE = 50;

/**
 * The name shown in the community: the one the member chose. Until they choose one, the first word of the account's
 * name only: accounts come from Google with a full name, and some members are minors. Nobody is asked for a name in order
 * to write, so an account that is called like the site's team is shown without its name.
 */
export const publicName = sql<string>`coalesce(${users.displayName}, case when ${users.role} = 'admin' then ${users.name} when ${users.name} ~* ${sql.raw(`'${RESERVED.source}'`)} then null else nullif(split_part(trim(${users.name}), ' ', 1), '') end, 'משתמש')`;

export interface Author {
  id: string;
  name: string;
  manager: boolean;
  /** Address of the picture that the member chose. */
  picture: string | null;
  /** Has a public profile: whoever chose a name. */
  profile: boolean;
}
export const authorColumns = {
  id: users.id,
  name: publicName,
  manager: sql<boolean>`${users.role} = 'admin'`,
  picture: sql<string | null>`'/avatars/' || ${users.picture}`,
  profile: sql<boolean>`${users.displayName} is not null`,
};

const visiblePost = (p: typeof posts = posts) => and(isNull(p.hiddenAt), isNull(p.deletedAt));

/** The person who reads: null when signed out and in "visitor view". */
export const getReader = cache(async () => {
  const [user, manages] = await Promise.all([getWriter(), seesHidden()]);
  if (!user) return null;
  const [row] = await getDb().select({ ...authorColumns, chosen: users.displayName, suspendedUntil: users.suspendedUntil }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!row) return null;
  return { ...row, manages, suspended: row.suspendedUntil && row.suspendedUntil > new Date() ? row.suspendedUntil : null };
});
export type Reader = NonNullable<Awaited<ReturnType<typeof getReader>>>;

/* ───────────── The list ───────────── */

export interface ThreadRow {
  id: number;
  title: string;
  tag: string;
  excerpt: string;
  author: Author;
  createdAt: Date;
  activityAt: Date;
  lastReplyBy: string | null;
  replies: number;
  pinned: boolean;
  locked: boolean;
  hidden: boolean;
  solved: boolean;
  /** Nobody but the asker has answered. */
  waiting: boolean;
  /** The reply in which the words of a search were found. */
  match: { id: number; author: string } | null;
  /** New messages since the reader's last visit. -1 = a new discussion that they have not opened. */
  fresh: number;
}

const like = (q: string) => `%${q.replace(/[%_\\]/g, "\\$&")}%`;
// Drizzle leaves the table's name out of a column in the fields of a query of one table, where a subquery would then take
// it for its own column
const threadId = sql`"thread"."id"`;
const userId = sql`"user"."id"`;
const live = sql`p.hidden_at is null and p.deleted_at is null`;
const answered = sql`exists (select 1 from post p where p.thread_id = ${threadId} and ${live} and p.author_id <> ${threads.authorId})`;
/** An answer that was warned about, or that waits for a check as dangerous, solves nothing. */
const solved = sql`exists (select 1 from post p where p.id = ${threads.acceptedPostId} and ${live}
  and not exists (select 1 from community_log l where l.post_id = p.id and l.kind = 'warn' and l.undone_at is null)
  and not exists (select 1 from report r where r.target_type = 'post' and r.target_id = p.id and r.reason = 'danger' and not r.resolved))`;
/** A discussion that its author deleted before anyone replied is gone. */
const exists = sql`not (${threads.deletedAt} is not null and not exists (select 1 from post p where p.thread_id = ${threadId} and ${live}))`;
/** What the team opens under "general" is an announcement, and does not ask for an answer. */
const announcement = sql`(${threads.tag} = 'general' and exists (select 1 from "user" u where u.id = ${threads.authorId} and u.role = 'admin'))`;
const waiting = sql`(not ${announcement} and ${threads.pinnedAt} is null and ${threads.lockedAt} is null and ${threads.deletedAt} is null and not ${answered} and not ${solved})`;

export async function listThreads(o: { tag?: string; filter?: Filter; query?: string; lesson?: string; /** For a profile: what this person opened and everyone sees, the newest first. */ author?: string; page?: number; limit?: number; /** Leaves out what the reader opened. */ others?: boolean }): Promise<{ rows: ThreadRow[]; more: boolean }> {
  const [all, reader] = await Promise.all([seesHidden(), getReader()]);
  const limit = o.limit ?? PAGE;
  const me = reader?.id ?? "";
  const where: (SQL | undefined)[] = [all ? undefined : isNull(threads.hiddenAt), exists];
  if (o.tag) where.push(eq(threads.tag, o.tag));
  if (o.others) where.push(ne(threads.authorId, me));
  if (o.lesson) where.push(eq(threads.lessonPath, o.lesson));
  if (o.author) where.push(openedBy(o.author));
  if (o.filter === "waiting") where.push(waiting);
  if (o.filter === "solved") where.push(solved);
  if (o.filter === "mine")
    where.push(
      sql`(${threads.authorId} = ${me} or exists (select 1 from post p where p.thread_id = ${threadId} and p.author_id = ${me}) or exists (select 1 from thread_member m where m.thread_id = ${threadId} and m.user_id = ${me} and m.following))`,
    );
  const q = o.query ? like(o.query) : null;
  if (q) where.push(sql`(${threads.title} ilike ${q} or ${threads.body} ilike ${q} or exists (select 1 from post p where p.thread_id = ${threadId} and ${live} and p.body ilike ${q}))`);

  const rows = await getDb()
    .select({
      id: threads.id,
      title: threads.title,
      tag: threads.tag,
      body: sql<string>`left(${threads.body}, 400)`,
      match: q ? sql<string | null>`case when ${threads.body} ilike ${q} then ${threads.body} else (select p.body from post p where p.thread_id = ${threadId} and ${live} and p.body ilike ${q} order by p.id limit 1) end` : sql<null>`null`,
      matchId: q ? sql<number | null>`case when ${threads.title} ilike ${q} or ${threads.body} ilike ${q} then null else (select p.id from post p where p.thread_id = ${threadId} and ${live} and p.body ilike ${q} order by p.id limit 1) end` : sql<null>`null`,
      author: authorColumns,
      createdAt: threads.createdAt,
      activityAt: threads.lastActivityAt,
      lastReplyBy: sql<string | null>`(select coalesce(u.display_name, case when u.role = 'admin' then u.name else nullif(split_part(trim(u.name), ' ', 1), '') end, 'משתמש') from post p join "user" u on u.id = p.author_id where p.thread_id = ${threadId} and ${live} order by p.id desc limit 1)`,
      replies: sql<number>`(select count(*)::int from post p where p.thread_id = ${threadId} and ${live})`,
      pinned: sql<boolean>`${threads.pinnedAt} is not null`,
      locked: sql<boolean>`${threads.lockedAt} is not null`,
      hidden: sql<boolean>`${threads.hiddenAt} is not null`,
      solved: sql<boolean>`${solved}`,
      waiting: sql<boolean>`${waiting}`,
      seen: sql<number | null>`(select m.last_read_post_id from thread_member m where m.thread_id = ${threadId} and m.user_id = ${me})`,
      news: sql<number>`(select count(*)::int from post p join thread_member m on m.thread_id = p.thread_id and m.user_id = ${me} where p.thread_id = ${threadId} and ${live} and p.id > m.last_read_post_id and p.author_id <> ${me})`,
    })
    .from(threads)
    .innerJoin(users, eq(users.id, threads.authorId))
    .where(and(...where))
    .orderBy(...(o.author ? [desc(threads.createdAt)] : [...(q ? [] : [sql`${threads.pinnedAt} desc nulls last`]), desc(threads.lastActivityAt)]), desc(threads.id))
    .limit(limit + 1)
    .offset(((o.page ?? 1) - 1) * limit);

  const found = rows.flatMap((r) => r.matchId ?? []);
  const writers = new Map(found.length ? (await getDb().select({ id: posts.id, name: publicName }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).where(inArray(posts.id, found))).map((p) => [p.id, p.name]) : []);
  const weekAgo = Date.now() - 7 * 86_400_000;
  return {
    more: rows.length > limit,
    rows: rows.slice(0, limit).map(({ body, match, matchId, seen, news, ...r }) => ({
      ...r,
      match: matchId ? { id: matchId, author: writers.get(matchId) ?? "" } : null,
      excerpt: o.query && match ? snippet(match, o.query) : body.replace(/\s+/g, " "),
      fresh: !reader || r.author.id === reader.id && seen === null ? 0 : seen === null ? (r.createdAt.getTime() > weekAgo ? -1 : 0) : news,
    })),
  };
}

/* ───────────── What one person wrote, as everyone sees it: managers too see no hidden message on a profile ───────────── */

const openedBy = (author: string) => and(eq(threads.authorId, author), isNull(threads.hiddenAt), isNull(threads.deletedAt));
const repliedBy = (author: string) => and(eq(posts.authorId, author), visiblePost(), isNull(threads.hiddenAt));
/** The asker marked this reply as the one that helped. */
const helped = sql<boolean>`(${threads.acceptedPostId} = ${posts.id} and ${solved})`;

export interface ReplyRow {
  id: number;
  threadId: number;
  title: string;
  excerpt: string;
  createdAt: Date;
  helped: boolean;
  /** A manager added a safety warning to it. */
  warned: boolean;
}

export async function listReplies(author: string, o: { page?: number; limit: number }): Promise<ReplyRow[]> {
  const rows = await getDb()
    .select({ id: posts.id, threadId: threads.id, title: threads.title, excerpt: sql<string>`left(${posts.body}, 400)`, createdAt: posts.createdAt, helped, warned: sql<boolean>`exists (select 1 from community_log l where l.post_id = ${posts.id} and l.kind = 'warn' and l.undone_at is null)` })
    .from(posts)
    .innerJoin(threads, eq(threads.id, posts.threadId))
    .where(repliedBy(author))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(o.limit)
    .offset(((o.page ?? 1) - 1) * o.limit);
  return rows.map((r) => ({ ...r, excerpt: r.excerpt.replace(/\s+/g, " ") }));
}

/** `helped` leaves out answers to one's own question. */
export async function countWritten(author: string): Promise<{ threads: number; replies: number; helped: number }> {
  const [opened, [row]] = await Promise.all([
    getDb().$count(threads, openedBy(author)),
    getDb()
      .select({ replies: count(), helped: sql<number>`(count(*) filter (where ${helped} and ${threads.authorId} <> ${posts.authorId}))::int` })
      .from(posts)
      .innerJoin(threads, eq(threads.id, posts.threadId))
      .where(repliedBy(author)),
  ]);
  return { threads: opened, replies: row?.replies ?? 0, helped: row?.helped ?? 0 };
}

export async function countTags(): Promise<Record<string, number>> {
  const all = await seesHidden();
  const rows = await getDb()
    .select({ tag: threads.tag, n: count() })
    .from(threads)
    .where(and(all ? undefined : isNull(threads.hiddenAt), exists))
    .groupBy(threads.tag);
  return Object.fromEntries(rows.map((r) => [r.tag, r.n]));
}

/** Earlier discussions with the words of a title, for "maybe it was already answered". */
export interface ThreadLink {
  id: number;
  title: string;
  replies: number;
  createdAt: Date;
}
const linkColumns = { id: threads.id, title: threads.title, createdAt: threads.createdAt, replies: sql<number>`(select count(*)::int from post p where p.thread_id = ${threadId} and ${live})` };

/** The newest discussions of a topic, or of the whole community. */
export async function findNewest(o: { tag?: string; except: number[]; limit: number }): Promise<ThreadLink[]> {
  return getDb()
    .select(linkColumns)
    .from(threads)
    .where(and(isNull(threads.hiddenAt), exists, o.tag ? eq(threads.tag, o.tag) : undefined, notInArray(threads.id, o.except)))
    .orderBy(desc(threads.createdAt), desc(threads.id))
    .limit(o.limit);
}

/** Beside a discussion: what is like it, and what is new in its topic. A topic with nothing else shows what is new in all of them. */
export async function findBeside(thread: { id: number; title: string; tag: string }): Promise<{ similar: ThreadLink[]; newest: ThreadLink[]; everywhere: boolean }> {
  const similar = await findSimilar(thread.title, thread.id);
  const except = [thread.id, ...similar.map((s) => s.id)];
  const newest = await findNewest({ tag: thread.tag, except, limit: 5 });
  if (newest.length) return { similar, newest, everywhere: false };
  return { similar, newest: await findNewest({ except, limit: 5 }), everywhere: true };
}

export async function findSimilar(title: string, except?: number): Promise<ThreadLink[]> {
  const words = [...new Set(title.match(/[\p{L}\p{N}]{3,}/gu) ?? [])].slice(0, 8);
  if (!words.length) return [];
  const score = sql.join(words.map((w) => sql`(case when ${threads.title} ilike ${like(w)} then 1 else 0 end)`), sql` + `);
  return getDb()
    .select(linkColumns)
    .from(threads)
    .where(and(isNull(threads.hiddenAt), exists, except ? ne(threads.id, except) : undefined, sql`(${score}) >= ${Math.min(2, words.length)}`))
    .orderBy(sql`(${score}) desc`, desc(threads.lastActivityAt))
    .limit(3);
}

/* ───────────── A discussion ───────────── */

export interface MessageView {
  /** 0 = the opening message. */
  id: number;
  state: "shown" | "hidden" | "deleted";
  /** null when the reader may not see who wrote it or what. */
  author: Author | null;
  doc: MessageDoc | null;
  text: string;
  createdAt: Date;
  /** Edited by the author. */
  editedAt: Date | null;
  mine: boolean;
  thanks: number;
  thanked: boolean;
  /** By a manager, from the log: what everyone is told. */
  edited: { at: Date; reason: Reason } | null;
  hidden: { at: Date; reason: Reason | null } | null;
  warning: string | null;
  /** An open report of dangerous advice: everyone is asked to wait. */
  caution: boolean;
  /** What the author and the managers also get about the last decision. */
  decision: DecisionView | null;
  reports: { reason: ReportReason; detail: string | null; n: number }[];
}

export interface DecisionView {
  id: number;
  kind: LogKind;
  reason: Reason | null;
  note: string | null;
  original: MessageDoc | null;
  appeal: { text: string; accepted: boolean | null; answer: string | null } | null;
  canAppeal: boolean;
}

export interface ThreadView {
  id: number;
  title: string;
  tag: string;
  createdAt: Date;
  lessonPath: string | null;
  authorId: string;
  hidden: boolean;
  locked: { reason: Reason | null; decision: DecisionView | null } | null;
  pinned: boolean;
  accepted: { id: number; byManager: boolean; author: string; excerpt: string; editedSince: boolean; risk: "warned" | "reported" | null } | null;
  /** "The title was changed by a manager", "moved from another topic". The earlier title is only for the author and the managers. */
  changes: { kind: "retitle" | "retag"; at: Date; from: string | null; reason: Reason | null }[];
  opening: MessageView;
  replies: MessageView[];
  replyCount: number;
  page: number;
  pages: number;
  /** The first message that the reader has not seen. */
  firstNew: number | null;
  lastId: number;
  following: boolean;
  /** Shown names of the quoted messages. */
  quotes: Record<number, { author: string; text: string }>;
}

type LogRow = typeof communityLog.$inferSelect;

export function decisionView(row: LogRow | undefined): DecisionView | null {
  if (!row) return null;
  const kind = row.kind as LogKind;
  const before = row.before as { doc?: MessageDoc | null; body?: string } | null;
  return {
    id: row.id,
    kind,
    reason: row.reason as Reason | null,
    note: row.note,
    original: kind === "edit" && before?.body !== undefined ? readDoc({ doc: before.doc ?? null, body: before.body }) : null,
    appeal: row.appeal ? { text: row.appeal, accepted: row.appealAccepted, answer: row.appealAnswer } : null,
    canAppeal: !row.appeal && !row.undoneAt && APPEALABLE.includes(kind) && Date.now() - row.createdAt.getTime() < APPEAL_DAYS * 86_400_000,
  };
}

/** What was removed by the edits that still hold: the text from before the first of them. */
const withFirst = (edit: LogRow | undefined, first: LogRow | undefined) => edit && { ...edit, before: first?.before ?? null };

/** The discussion, or "hidden" for someone who may only know that it was hidden. */
export async function getThread(id: number, at: { page?: number; message?: number }): Promise<ThreadView | "hidden" | null> {
  const db = getDb();
  const [[found], all, reader] = await Promise.all([
    db.select({ t: threads, author: authorColumns }).from(threads).innerJoin(users, eq(users.id, threads.authorId)).where(eq(threads.id, id)).limit(1),
    seesHidden(),
    getReader(),
  ]);
  if (!found) return null;
  const { t, author } = found;
  const me = reader?.id;
  if (t.hiddenAt && !all && me !== t.authorId) return "hidden";

  // a deleted reply keeps its place only while something follows it
  const shownPosts = and(
    eq(posts.threadId, id),
    sql`(${posts.deletedAt} is null or exists (select 1 from post p where p.thread_id = ${id} and p.id > ${posts.id} and p.deleted_at is null))`,
  );
  const [total, replyCount, [member]] = await Promise.all([
    db.$count(posts, shownPosts),
    db.$count(posts, and(eq(posts.threadId, id), visiblePost())),
    me ? db.select().from(threadMembers).where(and(eq(threadMembers.threadId, id), eq(threadMembers.userId, me))) : Promise.resolve([]),
  ]);
  if (t.deletedAt && total === 0 && !all) return null;
  const pages = Math.max(1, Math.ceil(total / REPLIES_PAGE));
  let page = Math.min(pages, Math.max(1, at.page ?? 1));
  if (at.message) {
    const n = await db.$count(posts, and(shownPosts, lte(posts.id, at.message)));
    page = Math.max(1, Math.ceil(n / REPLIES_PAGE));
  }

  const [rows, log, [accepted], [unseen], [last]] = await Promise.all([
    db
      .select({ p: posts, author: authorColumns })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .where(shownPosts)
      .orderBy(asc(posts.id))
      .limit(REPLIES_PAGE)
      .offset((page - 1) * REPLIES_PAGE),
    db.select().from(communityLog).where(and(eq(communityLog.threadId, id), isNull(communityLog.undoneAt), inArray(communityLog.kind, ["edit", "hide", "warn", "lock", "retitle", "retag"]))).orderBy(asc(communityLog.id)),
    t.acceptedPostId
      ? db.select({ id: posts.id, body: posts.body, editedAt: posts.editedAt, author: publicName }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).where(and(eq(posts.id, t.acceptedPostId), visiblePost()))
      : Promise.resolve([]),
    member && me ? db.select({ id: posts.id }).from(posts).where(and(eq(posts.threadId, id), visiblePost(), gt(posts.id, member.lastReadPostId), ne(posts.authorId, me))).orderBy(asc(posts.id)).limit(1) : Promise.resolve([]),
    db.select({ id: posts.id }).from(posts).where(eq(posts.threadId, id)).orderBy(desc(posts.id)).limit(1),
  ]);

  const ids = rows.map((r) => r.p.id);
  const target = (table: typeof votes | typeof reports) =>
    or(and(eq(table.targetType, "thread"), eq(table.targetId, id)), ids.length ? and(eq(table.targetType, "post"), inArray(table.targetId, ids)) : undefined);
  const [thanks, open] = await Promise.all([
    db.select({ type: votes.targetType, id: votes.targetId, n: count(), mine: sql<boolean>`bool_or(${votes.userId} = ${me ?? ""})` }).from(votes).where(target(votes)).groupBy(votes.targetType, votes.targetId),
    db.select({ type: reports.targetType, id: reports.targetId, reason: reports.reason, detail: reports.detail }).from(reports).where(and(eq(reports.resolved, false), target(reports))),
  ]);

  const latest = (kind: LogKind, postId: number | null) => log.filter((l) => l.kind === kind && l.postId === postId).at(-1);
  const notice = (row: LogRow | undefined) => (row ? { at: row.createdAt, reason: (row.reason ?? "other") as Reason } : null);

  function view(m: { id: number; body: string; doc: unknown; hiddenAt: Date | null; deletedAt: Date | null; editedAt: Date | null; createdAt: Date }, by: Author): MessageView {
    const type = m.id === 0 ? "thread" : "post";
    const postId = m.id || null;
    const mine = me !== undefined && by.id === me;
    const insider = mine || all;
    const state = m.deletedAt ? "deleted" : m.hiddenAt ? "hidden" : "shown";
    const readable = state === "shown" || (state === "hidden" && insider);
    const vote = thanks.find((v) => v.type === type && v.id === (postId ?? id));
    const mineReports = open.filter((r) => r.type === type && r.id === (postId ?? id));
    const grouped = new Map<string, { reason: ReportReason; detail: string | null; n: number }>();
    for (const r of mineReports) {
      const key = `${r.reason}|${r.detail ?? ""}`;
      const g = grouped.get(key);
      if (g) g.n++;
      else grouped.set(key, { reason: r.reason as ReportReason, detail: r.detail, n: 1 });
    }
    const hide = latest("hide", postId);
    const edit = latest("edit", postId);
    return {
      id: m.id,
      state,
      author: readable || insider ? by : null,
      doc: readable ? readDoc(m) : null,
      text: readable ? m.body : "",
      createdAt: m.createdAt,
      editedAt: readable ? m.editedAt : null,
      mine,
      thanks: vote?.n ?? 0,
      thanked: vote?.mine ?? false,
      edited: readable ? notice(edit) : null,
      hidden: m.hiddenAt ? { at: m.hiddenAt, reason: (hide?.reason ?? null) as Reason | null } : null,
      warning: readable ? (((latest("warn", postId)?.after as { text?: string } | null)?.text ?? null)) : null,
      caution: state === "shown" && mineReports.some((r) => r.reason === "danger"),
      decision: insider ? decisionView(state === "hidden" ? hide : withFirst(edit, log.find((l) => l.kind === "edit" && l.postId === postId))) : null,
      reports: all ? [...grouped.values()] : [],
    };
  }

  const opening = view({ ...t, id: 0 }, author);
  const replies = rows.map((r) => view(r.p, r.author));
  // a message that was taken down as spam leaves no trace for visitors
  const shown = replies.filter((r) => !(r.state === "hidden" && !r.author && r.hidden?.reason === "spam"));

  const wanted = [...new Set([opening, ...shown].flatMap((m) => (m.doc ? quotesOf(m.doc).map((q) => q.attrs.post) : [])))];
  const quotes: ThreadView["quotes"] = {};
  if (wanted.includes(0) && !t.deletedAt && !t.hiddenAt) quotes[0] = { author: author.name, text: t.body };
  const others = wanted.filter((q) => q > 0);
  if (others.length)
    for (const q of await db.select({ id: posts.id, body: posts.body, author: publicName }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).where(and(inArray(posts.id, others), eq(posts.threadId, id), visiblePost())))
      quotes[q.id] = { author: q.author, text: q.body };

  // what a message no longer says does not reach anyone inside a quote of it, also not the person who quoted
  for (const m of [opening, ...shown])
    if (m.doc)
      m.doc = { ...m.doc, content: m.doc.content.map((b) => (b.type === "quote" && !saysThat(quotes[b.attrs.post]?.text ?? "", b.attrs.text) ? { ...b, attrs: { ...b.attrs, name: "", text: "" } } : b)) };

  const lock = latest("lock", null);
  return {
    id,
    title: t.title,
    tag: t.tag,
    createdAt: t.createdAt,
    lessonPath: t.lessonPath && (await canViewLesson(t.lessonPath)) ? t.lessonPath : null,
    authorId: t.authorId,
    hidden: t.hiddenAt !== null,
    locked: t.lockedAt ? { reason: (lock?.reason ?? null) as Reason | null, decision: all || me === t.authorId ? decisionView(lock) : null } : null,
    pinned: t.pinnedAt !== null,
    accepted: accepted
      ? {
          id: accepted.id,
          byManager: t.acceptedByManager,
          author: accepted.author,
          excerpt: accepted.body.replace(/\s+/g, " ").slice(0, 240),
          editedSince: await editedSinceAccepted(id, accepted),
          risk: latest("warn", accepted.id) ? "warned" : (await db.$count(reports, and(eq(reports.resolved, false), eq(reports.reason, "danger"), eq(reports.targetType, "post"), eq(reports.targetId, accepted.id)))) ? "reported" : null,
        }
      : null,
    changes: (["retitle", "retag"] as const).flatMap((kind) => {
      const row = latest(kind, null);
      const before = row?.before as { tag?: string; title?: string } | null | undefined;
      return row ? [{ kind, at: row.createdAt, from: (kind === "retag" ? before?.tag : all || me === t.authorId ? before?.title : null) ?? null, reason: row.reason as Reason | null }] : [];
    }),
    opening,
    replies: shown,
    replyCount,
    page,
    pages,
    firstNew: unseen?.id ?? null,
    lastId: last?.id ?? 0,
    following: member?.following ?? false,
    quotes,
  };
}

async function editedSinceAccepted(threadId: number, post: { id: number; editedAt: Date | null }): Promise<boolean> {
  const [row] = await getDb().select({ at: communityLog.createdAt }).from(communityLog).where(and(eq(communityLog.threadId, threadId), eq(communityLog.postId, post.id), eq(communityLog.kind, "accept"))).orderBy(desc(communityLog.id)).limit(1);
  if (!row) return false;
  if (post.editedAt && post.editedAt > row.at) return true;
  const [edit] = await getDb().select({ id: communityLog.id }).from(communityLog).where(and(eq(communityLog.postId, post.id), eq(communityLog.kind, "edit"), gt(communityLog.createdAt, row.at))).limit(1);
  return edit !== undefined;
}

/** Can these words be quoted from that message, and whose are they? */
export async function quoteSource(threadId: number, post: number, text: string): Promise<{ authorId: string; name: string } | null> {
  const [row] =
    post === 0
      ? await db().select({ body: threads.body, authorId: threads.authorId, name: publicName }).from(threads).innerJoin(users, eq(users.id, threads.authorId)).where(and(eq(threads.id, threadId), isNull(threads.deletedAt)))
      : await db().select({ body: posts.body, authorId: posts.authorId, name: publicName }).from(posts).innerJoin(users, eq(users.id, posts.authorId)).where(and(eq(posts.id, post), eq(posts.threadId, threadId), visiblePost()));
  return row && saysThat(row.body, text) ? { authorId: row.authorId, name: row.name } : null;
}

/** People who can be mentioned: only those who have already written here, so that this is not a list of the accounts. */
export async function findPeople(query: string, thread: number | null, except: string): Promise<(Author & { here: boolean })[]> {
  const here = thread
    ? sql<boolean>`(exists (select 1 from post p where p.thread_id = ${thread} and p.author_id = ${userId} and ${live}) or exists (select 1 from thread t where t.id = ${thread} and t.author_id = ${userId}))`
    : sql<boolean>`false`;
  return db()
    .select({ ...authorColumns, here })
    .from(users)
    .where(
      and(
        ne(users.id, except),
        query ? sql`${publicName} ilike ${like(query)}` : undefined,
        sql`(exists (select 1 from post p where p.author_id = ${userId} and ${live}) or exists (select 1 from thread t where t.author_id = ${userId} and t.hidden_at is null))`,
      ),
    )
    .orderBy(sql`${here} desc`, sql`${publicName} ilike ${like(query).slice(1)} desc`, publicName)
    .limit(6);
}

/** The people behind these ids, as they may be mentioned. */
export async function peopleByIds(ids: string[]): Promise<Author[]> {
  return ids.length ? db().select(authorColumns).from(users).where(and(inArray(users.id, ids), sql`(exists (select 1 from post p where p.author_id = ${userId}) or exists (select 1 from thread t where t.author_id = ${userId}))`)) : [];
}

/* ───────────── Notifications ───────────── */

export interface Notice {
  id: number;
  kind: NoticeKind;
  href: string;
  /** null also when the discussion was hidden: its title may be the reason. */
  title: string | null;
  /** The start of the message that it is about. */
  excerpt: string | null;
  actor: string | null;
  count: number;
  at: Date;
  unread: boolean;
  decision: { kind: LogKind; reason: Reason | null; note: string | null; accepted: boolean | null; answer: string | null } | null;
  /** For new courses, lessons and articles. */
  news: NewsWords | null;
  /** For a report of a mistake in the content. */
  feedback: { title: string; reason: RejectReason | null; answer: string | null } | null;
}

/** A notification of a discussion that was hidden since then is not shown, except what was decided about the person or their report. */
const reachable = sql`(${notifications.threadId} is null or ${notifications.logId} is not null or ${notifications.kind} in ('report-handled', 'report-kept') or exists (select 1 from thread t where t.id = ${notifications.threadId} and t.hidden_at is null))`;

export async function countUnread(): Promise<number> {
  if (await getViewMode()) return 0;
  const user = await getSignedInUser();
  if (!user) return 0;
  const unread = and(eq(notifications.userId, user.id), isNull(notifications.readAt));
  const isNews = inArray(notifications.kind, [...NEWS_KINDS]);
  const [n, news] = await Promise.all([
    getDb().$count(notifications, and(unread, not(isNews), reachable)),
    getDb().select().from(notifications).where(and(unread, isNews)),
  ]);
  if (!news.length) return n;
  // what was hidden since then is not in the list, and so not in the number
  const now = await readNews();
  return n + news.filter((x) => newsNotice(x.kind as NewsKind, x.subject, x.items ?? [], now)).length;
}

export async function listNotices(userId: string, limit = 100): Promise<Notice[]> {
  const rows = await getDb()
    .select({
      n: notifications,
      title: sql<string | null>`case when ${threads.hiddenAt} is null or ${threads.authorId} = ${userId} then ${threads.title} end`,
      body: sql<string | null>`case when ${threads.hiddenAt} is null and ${posts.hiddenAt} is null then left(coalesce(${posts.body}, ${threads.body}), 200) end`,
      actor: sql<string | null>`case when ${users.id} is null then null else ${publicName} end`,
      log: communityLog,
      feedback: contentFeedback,
    })
    .from(notifications)
    .leftJoin(threads, eq(threads.id, notifications.threadId))
    .leftJoin(posts, eq(posts.id, notifications.postId))
    .leftJoin(users, eq(users.id, notifications.actorId))
    .leftJoin(communityLog, eq(communityLog.id, notifications.logId))
    .leftJoin(contentFeedback, eq(contentFeedback.id, notifications.feedbackId))
    .where(and(eq(notifications.userId, userId), reachable))
    .orderBy(sql`${notifications.readAt} is not null`, desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
  const told = new Set<number>();
  // of the news of one discussion that were already read, the last is enough
  const kept = rows.filter(({ n }) => n.kind !== "thread" || !n.readAt || !n.threadId || (!told.has(n.threadId) && told.add(n.threadId)));
  const now = kept.some(({ n }) => n.items) ? await readNews() : null;
  return kept.flatMap(({ n, title, body, actor, log, feedback }): Notice[] => {
    const news = n.items && now ? newsNotice(n.kind as NewsKind, n.subject, n.items, now) : null;
    if (n.items && !news) return [];
    return [
      {
        id: n.id,
        kind: n.kind as NoticeKind,
        href: news ? news.href : feedback ? feedback.href : n.threadId ? messageHref(n.threadId, n.postId) : "/community",
        title,
        excerpt: news ? news.excerpt : log?.kind === "warn" ? ((log.after as { text?: string } | null)?.text ?? null) : ["mention", "reply", "thread", "new-thread"].includes(n.kind) ? body?.replace(/\s+/g, " ").trim() || null : null,
        actor,
        count: n.count,
        at: n.createdAt,
        unread: n.readAt === null,
        decision: log && { kind: log.kind as LogKind, reason: log.reason as Reason | null, note: log.note, accepted: log.appealAccepted, answer: log.appealAnswer },
        news: news && news.words,
        // the reason and the words belong to the decision that holds now, which may be a later one
        feedback: feedback && { title: feedback.title, ...(n.kind === `feedback-${feedback.status}` ? { reason: feedback.reason as RejectReason | null, answer: feedback.answer } : { reason: null, answer: null }) },
      },
    ];
  });
}

/** The suspension that the reader is under, with its reason. */
export async function getSuspension(userId: string): Promise<DecisionView | null> {
  const [row] = await getDb().select().from(communityLog).where(and(eq(communityLog.subjectId, userId), eq(communityLog.kind, "suspend"), isNull(communityLog.undoneAt))).orderBy(desc(communityLog.id)).limit(1);
  return decisionView(row);
}

/* ───────────── For managers ───────────── */

export interface QueueItem {
  type: "thread" | "post";
  id: number;
  threadId: number;
  title: string;
  text: string;
  /** What the message said when it was reported, if its author has changed or deleted it since. */
  reported: string | null;
  author: Author;
  hidden: boolean;
  reports: { reason: ReportReason; detail: string | null; at: Date }[];
  /** How many decisions there were about this author before. */
  earlier: number;
}

const URGENCY: Record<string, number> = { danger: 0, private: 1 };

export async function listReports(): Promise<QueueItem[]> {
  const db = getDb();
  const open = await db.select().from(reports).where(eq(reports.resolved, false)).orderBy(asc(reports.id)).limit(500);
  const groups = new Map<string, typeof open>();
  for (const r of open) groups.set(`${r.targetType}:${r.targetId}`, [...(groups.get(`${r.targetType}:${r.targetId}`) ?? []), r]);
  const items: QueueItem[] = [];
  for (const list of groups.values()) {
    const { targetType: type, targetId: id } = list[0]!;
    const earlier = sql<number>`(select count(*)::int from community_log l where l.subject_id = ${users.id} and l.undone_at is null and l.kind in ('edit', 'hide', 'suspend'))`;
    const [row] =
      type === "thread"
        ? await db.select({ threadId: threads.id, title: threads.title, text: threads.body, hiddenAt: threads.hiddenAt, author: authorColumns, earlier }).from(threads).innerJoin(users, eq(users.id, threads.authorId)).where(eq(threads.id, id))
        : await db.select({ threadId: threads.id, title: threads.title, text: posts.body, hiddenAt: posts.hiddenAt, author: authorColumns, earlier }).from(posts).innerJoin(threads, eq(threads.id, posts.threadId)).innerJoin(users, eq(users.id, posts.authorId)).where(eq(posts.id, id));
    if (!row) continue;
    const { hiddenAt, ...rest } = row;
    const [version] = await db
      .select({ before: communityLog.before })
      .from(communityLog)
      .where(and(inArray(communityLog.kind, ["self-edit", "self-delete"]), eq(communityLog.threadId, row.threadId), type === "post" ? eq(communityLog.postId, id) : isNull(communityLog.postId), gt(communityLog.createdAt, list[0]!.createdAt)))
      .orderBy(asc(communityLog.id))
      .limit(1);
    items.push({ type, id, ...rest, reported: (version?.before as { body?: string } | null | undefined)?.body ?? null, hidden: hiddenAt !== null, reports: list.map((r) => ({ reason: r.reason as ReportReason, detail: r.detail, at: r.createdAt })) });
  }
  const rank = (i: QueueItem) => Math.min(...i.reports.map((r) => URGENCY[r.reason] ?? 2));
  return items.sort((a, b) => rank(a) - rank(b) || a.reports[0]!.at.getTime() - b.reports[0]!.at.getTime());
}

export interface LogEntry {
  id: number;
  kind: LogKind;
  at: Date;
  actor: string | null;
  subject: Author | null;
  threadId: number | null;
  postId: number | null;
  title: string | null;
  decision: DecisionView;
  /** The title or the topic before and after a change. */
  change: { from: string; to: string } | null;
  /** For an appeal: what the message says now. */
  text: string | null;
  undone: boolean;
}

/** What was done, or with `appeals` only the appeals that wait for an answer. */
export async function listLog(o: { appeals?: boolean; limit?: number } = {}): Promise<LogEntry[]> {
  const rows = await getDb()
    .select({
      log: communityLog,
      title: threads.title,
      text: sql<string | null>`case when ${communityLog.postId} is null then ${threads.body} else (select p.body from post p where p.id = ${communityLog.postId}) end`,
      subject: { ...authorColumns, exists: users.id },
      actor: sql<string | null>`(select coalesce(u.display_name, u.name) from "user" u where u.id = ${communityLog.actorId})`,
    })
    .from(communityLog)
    .leftJoin(threads, eq(threads.id, communityLog.threadId))
    .leftJoin(users, eq(users.id, communityLog.subjectId))
    .where(o.appeals ? and(isNotNull(communityLog.appeal), isNull(communityLog.appealAccepted)) : and(ne(communityLog.kind, "self-edit"), ne(communityLog.kind, "self-delete"), sql`not (${communityLog.kind} in ('accept', 'unaccept') and ${communityLog.actorId} = (select t.author_id from thread t where t.id = ${communityLog.threadId}))`))
    .orderBy(o.appeals ? asc(communityLog.appealedAt) : desc(communityLog.id))
    .limit(o.limit ?? 100);
  const changed = (v: unknown) => (v as { title?: string; tag?: string } | null)?.title ?? (v as { tag?: string } | null)?.tag;
  return rows.map(({ log, title, text, subject, actor }) => ({
    id: log.id,
    kind: log.kind as LogKind,
    at: log.createdAt,
    actor,
    subject: subject?.exists ? subject : null,
    threadId: log.threadId,
    postId: log.postId,
    title,
    decision: decisionView(log)!,
    change: ["retitle", "retag"].includes(log.kind) && changed(log.before) ? { from: changed(log.before)!, to: changed(log.after) ?? "" } : null,
    text: o.appeals ? text : null,
    undone: log.undoneAt !== null,
  }));
}

export async function listSuspended(): Promise<(Author & { until: Date })[]> {
  return getDb().select({ ...authorColumns, until: sql<Date>`${users.suspendedUntil}`.mapWith(users.suspendedUntil) }).from(users).where(gt(users.suspendedUntil, new Date()));
}

/** Messages and appeals that wait for a manager. */
export const communityWork = cache(async (): Promise<{ reports: number; appeals: number }> => {
  const db = getDb();
  const [[reported], appeals] = await Promise.all([
    db.select({ n: sql<number>`count(distinct (${reports.targetType}, ${reports.targetId}))::int` }).from(reports).where(eq(reports.resolved, false)),
    db.$count(communityLog, and(isNotNull(communityLog.appeal), isNull(communityLog.appealAccepted))),
  ]);
  return { reports: reported?.n ?? 0, appeals };
});
export const countCommunityWork = async () => {
  const w = await communityWork();
  return w.reports + w.appeals;
};
