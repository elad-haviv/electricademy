import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, asc, eq, isNull } from "drizzle-orm";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { getDb, posts, threads, users } from "@electricademy/db";
import { HideButton } from "@/components/manage/HideButton";
import { ReplyForm } from "@/components/forms";
import { COMMUNITY_TAGS, formatDate } from "@/lib/labels";
import { getSessionUser, isEditing } from "@/lib/session";
import { canViewLesson, seesHidden } from "@/lib/visibility";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

/** Each thread gets its own page title (WCAG 2.4.2). */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return {};
  const [row] = await getDb()
    .select({ title: threads.title, hiddenAt: threads.hiddenAt })
    .from(threads)
    .where(eq(threads.id, id))
    .limit(1)
    .catch(() => []);
  return row && (!row.hiddenAt || (await seesHidden())) ? { title: `${row.title} · קהילה` } : {};
}

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const db = getDb();
  const [thread] = await db
    .select({ thread: threads, author: users.name })
    .from(threads)
    .innerJoin(users, eq(users.id, threads.authorId))
    .where(eq(threads.id, id))
    .limit(1);
  const all = await seesHidden();
  if (!thread || (thread.thread.hiddenAt && !all)) notFound();

  const [replies, user] = await Promise.all([
    db
      .select({ post: posts, author: users.name })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .where(and(eq(posts.threadId, id), all ? undefined : isNull(posts.hiddenAt)))
      .orderBy(asc(posts.createdAt)),
    getSessionUser(),
  ]);

  const editing = await isEditing();
  const t = thread.thread;
  const lessonPath = t.lessonPath && (await canViewLesson(t.lessonPath)) ? t.lessonPath : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/community" className="text-sm text-brand-700 dark:text-brand-300">
        → חזרה לקהילה
      </Link>
      <Card>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {t.hiddenAt && <Badge>מוסתר</Badge>}
          <Badge>{COMMUNITY_TAGS[t.tag] ?? t.tag}</Badge>
          {thread.author ?? "משתמש"} · {formatDate(t.createdAt)}
          {lessonPath && (
            <Link href={`/tracks/${lessonPath}`} className="text-brand-700 dark:text-brand-300">
              📚 לשיעור
            </Link>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-extrabold">{t.title}</h1>
        <p className="mt-4 leading-8 whitespace-pre-wrap">{t.body}</p>
        {editing && <HideButton type="thread" id={t.id} hidden={t.hiddenAt !== null} />}
      </Card>

      <h2 className="text-lg font-bold">{replies.filter((r) => !r.post.hiddenAt).length} תגובות</h2>
      <ul className="space-y-3">
        {replies.map(({ post, author }) => (
          <li key={post.id}>
            <Card>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {author ?? "משתמש"} · {formatDate(post.createdAt)}
                {post.hiddenAt && " · מוסתר"}
              </p>
              <p className="mt-2 leading-7 whitespace-pre-wrap">{post.body}</p>
              {editing && <HideButton type="post" id={post.id} hidden={post.hiddenAt !== null} />}
            </Card>
          </li>
        ))}
      </ul>

      <Card>
        {user ? (
          <ReplyForm threadId={id} />
        ) : (
          <Link href={`/login?callbackUrl=/community/${id}`} className={buttonClass("secondary")}>
            התחברו כדי להגיב
          </Link>
        )}
      </Card>
    </div>
  );
}
