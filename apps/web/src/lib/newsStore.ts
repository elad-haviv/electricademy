import "server-only";
import { cache } from "react";
import { and, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { hasLesson, isLessonPublic, isPublic } from "@electricademy/content";
import { courseProgress, getDb, lessonProgress, notifications, projectFiles, publishedContent, users } from "@electricademy/db";
import { getCourses, getTracks, listArticles } from "./edits/catalog";
import { readEdits } from "./edits/store";
import { type News, type NewsKind, type Published, planNews } from "./news";

/** Everything that a visitor can open now. A track counts from its first written lesson. */
export const readNews = cache(async (): Promise<News> => {
  const [tracks, courses, articles] = await Promise.all([getTracks(), getCourses(), listArticles()]);
  const now = new Map<string, Published>();
  for (const t of tracks) {
    const key = `track:${t.slug}`;
    const lessons = t.modules.flatMap((m) => m.lessons.filter((l) => isLessonPublic(t, m, l) && hasLesson(t.slug, m.slug, l.slug)).map((l) => ({ path: `${t.slug}/${m.slug}/${l.slug}`, title: l.title })));
    if (!lessons.length) continue;
    now.set(key, { title: t.title, href: `/tracks/${t.slug}`, summary: t.description, ...(t.course && { twin: `course:${t.course}` }) });
    for (const l of lessons) now.set(`lesson:${l.path}`, { title: l.title, href: `/tracks/${l.path}`, of: key });
  }
  for (const c of courses) {
    const track = tracks.find((t) => t.course === c.slug);
    if (isPublic(c)) now.set(`course:${c.slug}`, { title: c.title, href: c.href, summary: c.description, ...(track && { twin: `track:${track.slug}` }) });
  }
  for (const a of articles) if (isPublic(a)) now.set(`article:${a.slug}`, { title: a.title, href: `/articles/${a.slug}`, summary: a.summary });
  return now;
});

const EVERY_MS = 60_000;
const LOCK = 7_301_126;
const memory = globalThis as unknown as { __newsAt?: number };

/**
 * Tells the users what is new. It is called when a signed-in person's bell is read, at most once a minute on each
 * server, and compares what is public now with what was public before. So it does not matter whether something was
 * published from the site or came with a new version of it, and nothing has to run by the clock.
 */
export async function tellNews(): Promise<void> {
  const at = Date.now();
  if (at - (memory.__newsAt ?? 0) < EVERY_MS) return;
  memory.__newsAt = at;
  try {
    if (!(await readEdits()).known) return;
    await reconcile(await readNews(), new Date(at));
  } catch (error) {
    console.error("[news] failed", error);
  }
}

async function reconcile(now: News, at: Date) {
  await getDb().transaction(async (tx) => {
    const [lock] = await tx.execute<{ ok: boolean }>(sql`select pg_try_advisory_xact_lock(${LOCK}) as ok`);
    if (!lock?.ok) return;
    const seen = await tx.select().from(publishedContent);
    const track = (keys: string[], toldAt: Date | null) => (keys.length ? tx.insert(publishedContent).values(keys.map((key) => ({ key, since: at, toldAt }))).onConflictDoNothing() : null);
    // the first time: what is on the site already is not news
    if (!seen.length) return void (await track([...now.keys()], at));

    const plan = planNews(now, seen, at);
    await track(plan.add, null);
    if (plan.forget.length) await tx.delete(publishedContent).where(inArray(publishedContent.key, plan.forget));
    if (plan.told.length)
      await tx.insert(publishedContent).values(plan.told.map((key) => ({ key, since: at, toldAt: at }))).onConflictDoUpdate({ target: publishedContent.key, set: { toldAt: at } });

    /** One unread notification of a kind, or of a course, gathers what is added until it is read. */
    const tell = async (kind: NewsKind, subject: string | null, items: string[], who?: SQL) => {
      if (!items.length) return;
      const added = JSON.stringify(items);
      const audience = sql`(select u.id from "user" u where not (u.muted_news ? ${kind}::text) ${who ? sql`and ${who}` : sql``})`;
      const same = and(eq(notifications.kind, kind), sql`${notifications.subject} is not distinct from ${subject}::text`, isNull(notifications.readAt));
      await tx.update(notifications).set({ items: sql`${notifications.items} || ${added}::jsonb`, createdAt: at }).where(and(same, sql`${notifications.userId} in ${audience}`));
      await tx.execute(sql`
        insert into notification (user_id, kind, subject, items, created_at)
        select a.id, ${kind}::text, ${subject}::text, ${added}::jsonb, ${at.toISOString()}::timestamp from ${audience} a
        where not exists (select 1 from notification n where n.user_id = a.id and n.kind = ${kind}::text and n.subject is not distinct from ${subject}::text and n.read_at is null)`);
    };
    await tell("new-course", null, plan.courses);
    await tell("new-article", null, plan.articles);
    for (const [key, lessons] of plan.lessons) {
      const slug = key.slice("track:".length);
      const course = now.get(key)?.twin?.slice("course:".length) ?? slug;
      await tell(
        "course-update",
        key,
        lessons,
        sql`(exists (select 1 from ${lessonProgress} p where p.user_id = u.id and p.lesson_path like ${`${slug}/%`})
          or exists (select 1 from ${courseProgress} c where c.user_id = u.id and c.course = ${course})
          or exists (select 1 from ${projectFiles} f where f.user_id = u.id and f.course = ${slug}))`,
      );
    }
  });
}

/** Will publishing this tell the users? Not when they were already told once. */
export async function wasTold(keys: string[]): Promise<boolean> {
  const rows = await getDb().select({ key: publishedContent.key }).from(publishedContent).where(and(inArray(publishedContent.key, keys), sql`${publishedContent.toldAt} is not null`)).limit(1);
  return rows.length > 0;
}

export async function mutedNews(userId: string): Promise<string[]> {
  const [row] = await getDb().select({ muted: users.mutedNews }).from(users).where(eq(users.id, userId)).limit(1);
  return row?.muted ?? [];
}
