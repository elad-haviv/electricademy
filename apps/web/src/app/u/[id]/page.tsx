import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buttonClass, cn } from "@electricademy/ui";
import { Avatar, ManagerBadge } from "@/components/community/Avatar";
import { sheet } from "@/components/community/styles";
import { ThreadRow } from "@/components/community/ThreadRow";
import { When } from "@/components/community/When";
import { HiddenBadge } from "@/components/HiddenBadge";
import { ClearProfile } from "@/components/profile/ClearProfile";
import { messageHref } from "@/lib/community/labels";
import { profileHref } from "@/lib/community/profile";
import { getReader } from "@/lib/community/store";
import { formatDate } from "@/lib/labels";
import { activityOf, articlesBy, getProfile } from "@/lib/profiles";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).id);
  if (!profile) return {};
  // members are found inside the site; only those who sign articles are also for search engines
  const writes = (await articlesBy(profile.id)).length > 0;
  return { title: profile.name, description: profile.bio ?? undefined, alternates: { canonical: profileHref(profile.id) }, ...(!writes && { robots: { index: false } }) };
}

const joined = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "Asia/Jerusalem" });

export default async function ProfilePage({ params }: Props) {
  const profile = await getProfile((await params).id);
  if (!profile) notFound();
  const [articles, activity, reader] = await Promise.all([articlesBy(profile.id), activityOf(profile.id), getReader()]);
  const mine = reader?.id === profile.id;
  const empty = !articles.length && !activity.threads.length && !activity.replies.length;
  return (
    <div className="space-y-8">
      <header className={cn(sheet, "flex flex-col gap-5 p-5 sm:flex-row sm:items-start lg:p-8")}>
        <Avatar person={profile} className="size-24! text-3xl! [&_svg]:size-10" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-extrabold lg:text-3xl">
            <bdi>{profile.name}</bdi>
            {profile.manager && <ManagerBadge />}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">באתר מאז {joined.format(profile.joinedAt)}</p>
          {profile.bio ? (
            <p className="mt-3 max-w-2xl whitespace-pre-line" dir="auto">
              {profile.bio}
            </p>
          ) : (
            mine && <p className="mt-3 text-slate-600 dark:text-slate-400">עוד לא כתבת כאן כמה מילים על עצמך.</p>
          )}
          {reader?.manages && !mine && !profile.manager && (profile.bio || profile.picture) && <ClearProfile userId={profile.id} />}
        </div>
        {mine && (
          <Link href="/dashboard/profile" className={buttonClass("secondary", "shrink-0 whitespace-nowrap")}>
            עריכת הפרופיל
          </Link>
        )}
      </header>

      {articles.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">מאמרים</h2>
          <ul className={cn(sheet, "divide-y divide-slate-200 dark:divide-slate-800")}>
            {articles.map((a) => (
              <li key={a.slug} className="relative px-4 py-4 hover:bg-slate-50 lg:px-6 lg:py-5 dark:hover:bg-slate-800/50">
                <h3 className="flex flex-wrap items-center gap-2 text-base font-bold lg:text-lg">
                  <Link href={`/articles/${a.slug}`} className="after:absolute after:inset-0">
                    {a.title}
                  </Link>
                  <HiddenBadge item={a} />
                </h3>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{a.summary}</p>
                <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-400">{formatDate(a.date)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activity.threads.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">דיונים אחרונים</h2>
          <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>
            {activity.threads.map((t) => (
              <ThreadRow key={t.id} t={t} heading="h3" />
            ))}
          </ul>
        </section>
      )}

      {activity.replies.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">תגובות אחרונות</h2>
          <ul className={cn(sheet, "divide-y divide-slate-200 dark:divide-slate-800")}>
            {activity.replies.map((r) => (
              <li key={r.id} className="relative px-4 py-4 hover:bg-slate-50 lg:px-6 dark:hover:bg-slate-800/50">
                <h3 className="font-bold">
                  <Link href={messageHref(r.threadId, r.id)} className="after:absolute after:inset-0">
                    <span dir="auto">{r.title}</span>
                  </Link>
                </h3>
                <p className="mt-0.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400" dir="auto">
                  {r.excerpt}
                </p>
                <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400">
                  <When date={r.createdAt} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {empty && <p className="text-slate-600 dark:text-slate-400">עוד אין כאן מאמרים או דיונים.</p>}
    </div>
  );
}
