import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { isPublic } from "@electricademy/content";
import { buttonClass, cn } from "@electricademy/ui";
import { Avatar, ManagerBadge } from "@/components/community/Avatar";
import { ClearProfile } from "@/components/profile/ClearProfile";
import { Articles, Replies, Threads } from "@/components/profile/Written";
import { helpedText, repliesText, threadsText } from "@/lib/community/labels";
import { profileHref } from "@/lib/community/profile";
import { countWritten, getReader, listReplies, listThreads } from "@/lib/community/store";
import { articlesBy, getProfile } from "@/lib/profiles";

export const dynamic = "force-dynamic";

/** Rows of each kind on the profile, and on a page of a full list. */
const SHORT = 5;
const FULL = 20;
const LISTS = { articles: "מאמרים", threads: "דיונים", replies: "תגובות" };
type List = keyof typeof LISTS;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ show?: string; page?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  const profile = await getProfile(id);
  if (!profile) return {};
  // members are found inside the site; only those who sign articles are also for search engines, and never a list of all they wrote
  const listed = show === undefined && (await articlesBy(profile.id)).length > 0;
  const list = Object.hasOwn(LISTS, show ?? "") ? `${LISTS[show as List]} של ` : "";
  return { title: `${list}${profile.name}`, description: profile.bio ?? undefined, alternates: { canonical: profileHref(profile.id) }, ...(!listed && { robots: { index: false } }) };
}

const joined = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "Asia/Jerusalem" });
const more = "inline-flex min-h-11 items-center font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-300";

export default async function ProfilePage({ params, searchParams }: Props) {
  const [{ id }, at] = await Promise.all([params, searchParams]);
  const profile = await getProfile(id);
  if (!profile) notFound();
  const [articles, written, reader] = await Promise.all([articlesBy(profile.id), countWritten(profile.id), getReader()]);
  const totals = { articles: articles.length, threads: written.threads, replies: written.replies };
  const mine = reader?.id === profile.id;
  const href = (show: List, page = 1) => `${profileHref(profile.id)}?show=${show}${page > 1 ? `&page=${page}` : ""}`;

  const show = Object.hasOwn(LISTS, at.show ?? "") && totals[at.show as List] > 0 ? (at.show as List) : null;
  if (at.show !== undefined && !show) redirect(profileHref(profile.id));
  if (show) {
    const pages = Math.ceil(totals[show] / FULL);
    const page = Math.min(pages, Math.max(1, Math.floor(Number(at.page)) || 1));
    const [newer, older] = show === "replies" ? ["חדשות יותר", "ישנות יותר"] : ["חדשים יותר", "ישנים יותר"];
    return (
      <>
        <Link href={profileHref(profile.id)} className={cn(more, "text-sm")}>
          → חזרה לפרופיל
        </Link>
        <header className="mt-1 flex items-center gap-4">
          <Avatar person={profile} className="size-14! text-lg!" />
          <h1 className="text-2xl font-extrabold lg:text-3xl">
            {LISTS[show]} של <bdi>{profile.name}</bdi>
          </h1>
        </header>
        <nav aria-label="מה להציג" className="mt-5 mb-6 flex flex-wrap gap-1">
          {(Object.keys(LISTS) as List[])
            .filter((l) => totals[l] > 0)
            .map((l) => (
              <Link
                key={l}
                href={href(l)}
                aria-current={l === show ? "page" : undefined}
                className={cn("inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold md:min-h-9", l === show ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-800")}
              >
                {LISTS[l]} ({totals[l]})
              </Link>
            ))}
        </nav>
        {show === "articles" ? (
          <Articles items={articles.slice((page - 1) * FULL, page * FULL)} heading="h2" />
        ) : show === "threads" ? (
          <Threads items={(await listThreads({ author: profile.id, page, limit: FULL })).rows} heading="h2" />
        ) : (
          <Replies items={await listReplies(profile.id, { page, limit: FULL })} heading="h2" />
        )}
        {pages > 1 && (
          <nav aria-label="עמודים" className="mt-6 flex items-center justify-between gap-3 text-sm">
            {page > 1 ? (
              <Link href={href(show, page - 1)} className={buttonClass("secondary", "min-h-11")}>
                → {newer}
              </Link>
            ) : (
              <span />
            )}
            <span>
              עמוד {page} מתוך {pages}
            </span>
            {page < pages ? (
              <Link href={href(show, page + 1)} className={buttonClass("secondary", "min-h-11")}>
                {older} ←
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </>
    );
  }

  const [threads, replies] = await Promise.all([listThreads({ author: profile.id, limit: SHORT }), listReplies(profile.id, { limit: SHORT })]);
  const both = threads.rows.length > 0 && replies.length > 0;
  /** `phone`: how many of them a phone shows. */
  const section = (list: List, title: string, phone: number, rows: ReactNode) => (
    <section aria-labelledby={list}>
      <h2 id={list} className="mb-4 text-xl font-bold lg:text-2xl">
        {title}
      </h2>
      {rows}
      {totals[list] > phone && (
        <Link href={href(list)} className={cn(more, "mt-3", totals[list] <= SHORT && "lg:hidden")}>
          לכל ה{LISTS[list]} ({totals[list]}) ←
        </Link>
      )}
    </section>
  );
  return (
    <div className="space-y-10">
      <div>
        <header className="on-dark grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 rounded-2xl bg-[#0d1a4a] p-5 text-white lg:gap-x-8 lg:rounded-3xl lg:px-10 lg:py-9">
          <Avatar person={profile} className={cn("size-20! text-2xl! lg:size-32! lg:text-4xl! lg:row-span-2 [&_svg]:size-9 lg:[&_svg]:size-14", profile.manager && !profile.picture && "bg-spark-400! text-[#0d1a4a]!", !profile.manager && !profile.picture && "dark:bg-brand-100! dark:text-[#0d1a4a]!")} />
          <div className="min-w-0 lg:self-end">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-extrabold tracking-tight wrap-anywhere lg:text-4xl">
              <bdi>{profile.name}</bdi>
              {profile.manager && <ManagerBadge onDark />}
            </h1>
            <p className="mt-1 text-sm text-brand-100 lg:text-base">באתר מאז {joined.format(profile.joinedAt)}</p>
          </div>
          <div className="max-lg:col-span-2 max-lg:mt-4 lg:mt-3 lg:self-start">
            {profile.bio && (
              <p className="max-w-3xl leading-7 whitespace-pre-line wrap-anywhere lg:text-lg" dir="auto">
                {profile.bio}
              </p>
            )}
            {(written.threads > 0 || written.replies > 0) && (
              <ul className="mt-2 flex flex-wrap gap-x-6 lg:mt-3 font-semibold text-spark-400">
                {written.threads > 0 && (
                  <li>
                    <Link href={href("threads")} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline lg:min-h-8">
                      {threadsText(written.threads)}
                    </Link>
                  </li>
                )}
                {written.replies > 0 && (
                  <li>
                    <Link href={href("replies")} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline lg:min-h-8">
                      {repliesText(written.replies)}
                    </Link>
                  </li>
                )}
                {written.helped > 0 && <li className="flex min-h-11 items-center text-white lg:min-h-8">{helpedText(written.helped)}</li>}
              </ul>
            )}
            {mine && (
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link href="/dashboard/profile" className={buttonClass("spark", "min-h-11")}>
                  {profile.bio ? "עריכת הפרופיל" : "להוסיף כמה מילים עליך"}
                </Link>
                <span className="text-sm text-brand-100">{articles.every(isPublic) ? "כך כולם רואים את הפרופיל שלך." : "כך כולם רואים את הפרופיל שלך, בלי המאמרים שעוד לא ציבוריים."}</span>
              </p>
            )}
          </div>
        </header>
        {reader?.manages && !mine && !profile.manager && (profile.bio || profile.picture) && <ClearProfile userId={profile.id} />}
      </div>

      {articles.length > 0 && section("articles", "מאמרים", SHORT, <Articles items={articles.slice(0, SHORT)} />)}
      <div className={cn("space-y-10", both && "lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-12 lg:space-y-0")}>
        {threads.rows.length > 0 && section("threads", "דיונים בקהילה", 3, <Threads items={threads.rows} short />)}
        {replies.length > 0 && section("replies", "תגובות אחרונות", 3, <Replies items={replies} short />)}
      </div>

      {!articles.length && !threads.rows.length && !replies.length && (
        <div className="space-y-4 text-lg text-slate-600 dark:text-slate-300">
          <p>{mine ? "כאן יופיעו הדיונים שתפתחו והתגובות שתכתבו." : "עוד אין כאן פעילות בקהילה."}</p>
          {mine && (
            <Link href="/community/new" className={buttonClass("primary", "min-h-11")}>
              פתיחת דיון
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
