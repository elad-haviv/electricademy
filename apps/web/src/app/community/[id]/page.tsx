import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { ArrowDown, BookOpen, CheckCircle2, EyeOff, Lock, Pin } from "lucide-react";
import { buttonClass, cn } from "@electricademy/ui";
import { getDb, threads } from "@electricademy/db";
import { BesideThread } from "@/components/community/BesideThread";
import { DecisionNote, Message } from "@/components/community/Message";
import { quietButton, sheet, withAside } from "@/components/community/styles";
import { SuspendedNote } from "@/components/community/SuspendedNote";
import { FollowButton, MarkRead, TitleTools, WriteButton } from "@/components/community/ThreadTools";
import { When } from "@/components/community/When";
import { ReplyForm } from "@/components/community/WriteForm";
import { lessonTitle } from "@/lib/community/lesson";
import { because, messageHref, repliesText, shortDate } from "@/lib/community/labels";
import { findBeside, getReader, getThread } from "@/lib/community/store";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { getSessionUser } from "@/lib/session";
import { seesHidden } from "@/lib/visibility";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string; m?: string; new?: string }> };
const positive = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 2 ** 31 ? Number(v) : undefined);

/** Each thread gets its own page title (WCAG 2.4.2). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = positive((await params).id);
  if (!id) return {};
  const [row] = await getDb()
    .select({ title: threads.title, body: threads.body, hiddenAt: threads.hiddenAt })
    .from(threads)
    .where(eq(threads.id, id))
    .limit(1)
    .catch(() => []);
  if (row?.hiddenAt && !(await seesHidden())) return { title: "דיון מוסתר · קהילה", robots: { index: false } };
  return row ? { title: `${row.title} · קהילה`, description: row.body.replace(/\s+/g, " ").slice(0, 160) } : {};
}

export default async function ThreadPage({ params, searchParams }: Props) {
  const id = positive((await params).id);
  if (!id) notFound();
  const at = await searchParams;
  const [first, reader] = await Promise.all([getThread(id, { page: positive(at.page), message: positive(at.m) }), getReader()]);
  if (!first) notFound();
  const back = (
    <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 dark:text-brand-300">
      → חזרה לקהילה
    </Link>
  );
  if (first === "hidden")
    return (
      <>
        {back}
        <div className={cn(sheet, "mt-1 space-y-2 p-8 text-center")}>
          <EyeOff className="mx-auto size-8 text-slate-600 dark:text-slate-400" aria-hidden />
          <h1 className="text-xl font-bold">הדיון הוסתר על ידי מנהל האתר</h1>
          <p>
            למה מסתירים, ואיך מערערים:{" "}
            <Link href="/community/rules" className="font-semibold underline underline-offset-4">
              כללי הקהילה
            </Link>
          </p>
        </div>
      </>
    );
  // the first message that is new may be on a later page
  const t = at.new && first.firstNew && !first.replies.some((r) => r.id === first.firstNew) ? await getThread(id, { message: first.firstNew }) : first;
  if (!t || t === "hidden") notFound();

  const [lesson, beside, signedIn] = await Promise.all([t.lessonPath ? lessonTitle(t.lessonPath) : null, findBeside(t), getSessionUser()]);
  const manages = reader?.manages ?? false;
  const context = { threadId: t.id, quotes: t.quotes, me: reader?.id };
  const canReply = reader && !reader.suspended && (!t.locked || manages);
  const more = <BesideThread {...beside} tag={t.tag} topic={COMMUNITY_TAGS[t.tag] ?? t.tag} />;
  const pageHref = (p: number) => (p > 1 ? `/community/${id}?page=${p}` : `/community/${id}`);
  const pager = t.pages > 1 && (
    <nav aria-label="עמודי הדיון" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-3 text-sm lg:px-8 dark:border-slate-800">
      {t.page > 1 ? (
        <Link href={pageHref(t.page - 1)} className={buttonClass("secondary", "min-h-11")}>
          → תגובות קודמות
        </Link>
      ) : (
        <span />
      )}
      <span>
        עמוד {t.page} מתוך {t.pages}
      </span>
      {t.page < t.pages ? (
        <Link href={pageHref(t.page + 1)} className={buttonClass("secondary", "min-h-11")}>
          תגובות נוספות ←
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );

  return (
    <>
      {back}
      <div className={cn("mt-1", withAside)}>
        <div className="min-w-0">
          <Message
            m={t.opening}
            thread={t}
            reader={reader}
            opening={{
              head: (
                <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-brand-100">
              <Link href={`/community?tag=${t.tag}`} className="inline-flex min-h-6 items-center rounded-full bg-white/10 px-3 font-semibold text-brand-100 hover:underline">
                {COMMUNITY_TAGS[t.tag] ?? t.tag}
              </Link>
              {t.pinned && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Pin className="size-3.5" aria-hidden />
                  נעוץ
                </span>
              )}
              {t.locked && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Lock className="size-3.5" aria-hidden />
                  נעול
                </span>
              )}
              {t.accepted && !t.accepted.risk && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  נפתר
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl leading-tight text-white font-extrabold text-balance lg:text-3xl" dir="auto">
              {t.title}
            </h1>
            {t.changes.map((c) => (
              <p key={c.kind} className="mt-1 text-[13px] text-brand-100">
                {c.kind === "retitle" ? `הכותרת שונתה על ידי מנהל האתר${c.reason ? `, ${because(c.reason)}` : ""}` : `הועבר על ידי מנהל האתר${c.from ? ` מהנושא "${COMMUNITY_TAGS[c.from] ?? c.from}"` : " מנושא אחר"}`} · <span className="[unicode-bidi:isolate]">{shortDate(c.at)}</span>
                {c.kind === "retitle" && c.from && (
                  <span className="block">
                    הכותרת הקודמת (רק {t.opening.mine ? "אתם" : "הכותב"} ומנהלי האתר רואים): <bdi>{c.from}</bdi>
                  </span>
                )}
              </p>
            ))}
            {lesson && (
              <p className="mt-2 flex items-center gap-2 text-sm">
                <BookOpen className="size-4 shrink-0" aria-hidden />
                <span>
                  מתוך השיעור{" "}
                  <Link href={`/tracks/${lesson.path}`} className="font-semibold text-brand-200 underline underline-offset-4">
                    {lesson.title}
                  </Link>
                </span>
              </p>
            )}
                </>
              ),
              tools: manages && <TitleTools threadId={t.id} title={t.title} tag={t.tag} mine={t.opening.mine} />,
              after: t.accepted && (
                <>
          {t.accepted?.risk && (
            <p className="mx-4 mb-5 flex flex-wrap items-center gap-x-2 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-950 ring-1 ring-amber-300 lg:mx-8 lg:mb-8 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800">
              {t.accepted.risk === "warned" ? "לתשובה שסומנה נוספה אזהרת בטיחות. קראו אותה לפני שפועלים." : "דווח שהתשובה שסומנה אולי מסוכנת. אל תפעלו לפיה עד שנבדוק."}
              <Link href={messageHref(t.id, t.accepted.id)} className="inline-flex min-h-11 items-center underline underline-offset-4 md:min-h-8">
                לתשובה
              </Link>
            </p>
          )}
          {t.accepted && !t.accepted.risk && (
            <div className="mx-4 mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950 ring-1 ring-emerald-200 lg:mx-8 lg:mb-8 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-900">
              <p className="flex flex-wrap items-center gap-x-2 font-bold">
                <CheckCircle2 className="size-4" aria-hidden />
                <span>
                  התשובה שעזרה, מאת <bdi>{t.accepted.author}</bdi>
                </span>
              </p>
              <p className="mt-1 line-clamp-3" dir="auto">
                {t.accepted.excerpt}
              </p>
              <Link href={messageHref(t.id, t.accepted.id)} className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4 md:min-h-8">
                לתשובה המלאה
                <ArrowDown className="size-4" aria-hidden />
              </Link>
            </div>
          )}
                </>
              ),
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pt-7 pb-2 lg:px-8 dark:border-slate-700">
            <h2 className="text-xl font-bold">{repliesText(t.replyCount)}</h2>
            <div className="-me-2.5 flex flex-wrap">
              {t.replies.length > 5 && (
                <Link href={messageHref(t.id, t.lastId)} className={quietButton}>
                  <ArrowDown className="size-4" aria-hidden />
                  לתגובה האחרונה
                </Link>
              )}
              {canReply && t.replies.length > 1 && <WriteButton small />}
              {reader && <FollowButton threadId={t.id} on={t.following} />}
            </div>
          </div>
          {t.page > 1 && pager}
          {t.replies.length > 0 ? (
            <ol className="replies divide-y divide-slate-200 dark:divide-slate-800">
              {t.replies.map((m) => (
                <li key={m.id} className="has-[[data-box]]:border-transparent [&:has(+li_[data-box])]:border-transparent">
                  {m.id === t.firstNew && (
                    <p id="new" className="mt-3 scroll-mt-24 rounded-lg bg-brand-100 px-3 py-1.5 text-sm font-bold text-brand-800 lg:px-8 dark:bg-brand-950 dark:text-brand-200">
                      חדש מכאן
                    </p>
                  )}
                  <Message m={m} thread={t} reader={reader} landed={m.id === positive(at.m)} />
                </li>
              ))}
            </ol>
          ) : (
            !t.locked && <p className="py-5 text-slate-700 lg:px-8 dark:text-slate-300">עוד אין תשובה. יודעים? גם כיוון חלקי עוזר.</p>
          )}
          {pager}

          <section id="reply" aria-label="כתיבת תגובה" className="scroll-mt-24 space-y-4 border-t border-slate-300 py-6 lg:px-8 dark:border-slate-700">
            {t.locked && (
              <div className="rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
                <p className="flex items-center gap-2 font-bold">
                  <Lock className="size-4 shrink-0" aria-hidden />
                  הדיון ננעל על ידי מנהל האתר, ואי אפשר להוסיף תגובות.
                </p>
                {t.locked.reason && <p className="mt-1 text-sm">{because(t.locked.reason)}.</p>}
                {manages && <p className="mt-1 text-sm">מנהלים עדיין יכולים להגיב.</p>}
                {t.locked.decision && <DecisionNote d={t.locked.decision} mine={t.opening.mine} manages={manages} context={context} />}
              </div>
            )}
            {canReply ? (
              <>
                <h2 className="text-lg font-bold">התגובה שלך</h2>
                <ReplyForm threadId={t.id} me={{ id: reader.id, name: reader.name }} following={t.following} />
              </>
            ) : reader?.suspended ? (
              <SuspendedNote reader={reader} />
            ) : (
              !reader &&
              !t.locked && (
                <div className="space-y-3 rounded-2xl bg-white p-5 text-center ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                  <p className="text-lg font-bold">יש לכם תשובה או שאלת המשך?</p>
                  {signedIn ? (
                    <p>כאן מופיע לחבר קהילה טופס התגובה.</p>
                  ) : (
                    <Link href={`/login?callbackUrl=${encodeURIComponent(`/community/${id}#reply`)}`} className={buttonClass("primary", "min-h-11")}>
                      התחברות כדי להגיב
                    </Link>
                  )}
                </div>
              )
            )}
            <p className="text-sm text-slate-700 lg:hidden dark:text-slate-300">התשובות כאן הן ללימוד. הן לא מחליפות חשמלאי בעל רישיון מתאים.</p>
          </section>
          <div className="space-y-6 border-t border-slate-300 pt-6 text-sm lg:hidden dark:border-slate-700">{more}</div>
        </div>

        <aside aria-label="על הדיון" className="hidden space-y-8 text-sm lg:sticky lg:top-24 lg:block lg:self-start">
          {canReply && <WriteButton />}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-slate-600 dark:text-slate-400">נפתח</dt>
            <dd>
              <When date={t.createdAt} />
            </dd>
            <dt className="text-slate-600 dark:text-slate-400">תגובות</dt>
            <dd>{t.replyCount}</dd>
          </dl>
          {more}
          <p className="leading-6 text-slate-700 dark:text-slate-300">
            התשובות כאן הן ללימוד. הן לא מחליפות חשמלאי בעל רישיון מתאים.{" "}
            <Link href="/community/rules" className="font-semibold underline underline-offset-4">
              כללי הקהילה
            </Link>
          </p>
        </aside>
      </div>
      {reader && <MarkRead threadId={t.id} lastId={t.page === t.pages ? t.lastId : (t.replies.at(-1)?.id ?? 0)} />}
    </>
  );
}
