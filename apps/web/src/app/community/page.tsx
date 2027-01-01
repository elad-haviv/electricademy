import { Night } from "@/components/Night";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search, Shield } from "lucide-react";
import { buttonClass, cn } from "@electricademy/ui";
import { field, manageAction, quietButton, sheet, withAside } from "@/components/community/styles";
import { ThreadRow } from "@/components/community/ThreadRow";
import { TopicSelect } from "@/components/community/TopicSelect";
import { ImageTools } from "@/components/manage/ImageTools";
import { AsideLinks, asideLinkClass } from "@/components/reading/ReadingPage";
import { FILTERS, type Filter } from "@/lib/community/labels";
import { communityWork, countTags, getReader, listThreads } from "@/lib/community/store";
import { lessonTitle } from "@/lib/community/lesson";
import { siteImage } from "@/lib/edits/catalog";
import { COMMUNITY_TAGS } from "@/lib/labels";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "קהילה", description: "שואלים, עונים ולומדים חשמל יחד: יסודות, בגרות, מה״ט, רישוי, מתקנים ותקנות." };

type Params = { tag?: string; filter?: string; q?: string; lesson?: string; page?: string };
const one = (v: unknown) => (typeof v === "string" ? v : "");

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const reader = await getReader();
  const tag = Object.hasOwn(COMMUNITY_TAGS, one(params.tag)) ? one(params.tag) : undefined;
  const filter = (Object.hasOwn(FILTERS, one(params.filter)) && (params.filter !== "mine" || reader) ? params.filter : "all") as Filter;
  const query = one(params.q).trim().slice(0, 80);
  const lesson = one(params.lesson) ? await lessonTitle(one(params.lesson)) : null;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(params.page)) || 1));

  /** The same list with something changed; changing what is listed goes back to its first page. */
  const href = (change: { tag?: string; filter?: Filter; q?: string; lesson?: string; page?: number }) => {
    const next = { tag, filter, q: query, lesson: lesson?.path, page: 1, ...change };
    const s = new URLSearchParams();
    if (next.tag) s.set("tag", next.tag);
    if (next.filter !== "all") s.set("filter", next.filter);
    if (next.q) s.set("q", next.q);
    if (next.lesson) s.set("lesson", next.lesson);
    if (next.page > 1) s.set("page", String(next.page));
    return s.size ? `/community?${s}` : "/community";
  };

  const [{ rows, more }, counts, open, image, work] = await Promise.all([
    listThreads({ tag, filter, query, lesson: lesson?.path, page }),
    countTags(),
    filter === "waiting" ? { rows: [] } : listThreads({ filter: "waiting", limit: 3, others: true }),
    siteImage("community"),
    reader?.manages ? communityWork() : null,
  ]);
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const topics = Object.entries(COMMUNITY_TAGS);
  const newHref = `/community/new${lesson ? `?lesson=${encodeURIComponent(lesson.path)}` : tag ? `?tag=${tag}` : ""}`;

  return (
    <>
      <Night />
      <header className="bleed night on-dark relative isolate -mt-6 overflow-hidden bg-[#0d1a4a] text-white">
        {image && (
          <div className="absolute inset-y-0 end-0 -z-10 hidden w-1/2 md:block">
            <Image src={image} alt="" fill sizes="(min-width: 768px) 40rem, 1px" className="object-cover opacity-70" priority />
            <div aria-hidden className="absolute inset-0 bg-linear-to-l from-[#0d1a4a] to-transparent" />
          </div>
        )}
        <ImageTools kind="banner" id="community" shown={Boolean(image)} className="absolute end-3 top-3 max-md:hidden" />
        <div className="site-width mx-auto flex items-center justify-between gap-4 px-4 py-6 md:min-h-56">
        <div>
          <h1 className="text-3xl font-black tracking-tight lg:text-5xl">קהילה</h1>
          <p className="mt-1 text-base text-brand-100 lg:text-lg">שואלים, עונים ולומדים חשמל יחד</p>
        </div>
        <Link href={newHref} className={buttonClass("spark", "min-h-11 shrink-0")}>
          <Plus className="size-4" aria-hidden />
          דיון חדש
        </Link>
        </div>
        <div aria-hidden className="live-line rounded-none!" />
      </header>

      <div className={cn("mt-6", withAside)}>
        <div className="min-w-0">
          <div className="mb-4 space-y-3">
            <div className="flex gap-2">
              <form role="search" action="/community" className="relative min-w-0 flex-1">
                {tag && <input type="hidden" name="tag" value={tag} />}
                {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
                {lesson && <input type="hidden" name="lesson" value={lesson.path} />}
                <input type="search" name="q" key={query} defaultValue={query} maxLength={80} aria-label="חיפוש בקהילה" placeholder="חיפוש בקהילה" className={cn(field, "w-full pe-12!")} />
                <button aria-label="חיפוש" className="absolute end-0 top-0 grid size-11 place-items-center rounded-xl text-slate-700 dark:text-slate-200">
                  <Search className="size-5" aria-hidden />
                </button>
              </form>
              <TopicSelect className="w-36 shrink-0 lg:hidden" value={href({})} options={[{ href: href({ tag: undefined }), label: "כל הנושאים" }, ...topics.map(([value, label]) => ({ href: href({ tag: value }), label }))]} />
            </div>
            <nav aria-label="סינון הדיונים" className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:px-0">
              {(Object.entries(FILTERS) as [Filter, string][])
                .filter(([f]) => f !== "mine" || reader)
                .map(([f, label]) => (
                  <Link
                    key={f}
                    href={href({ filter: f })}
                    aria-current={f === filter ? "page" : undefined}
                    className={cn("inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold md:min-h-9", f === filter ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-800")}
                  >
                    {label}
                  </Link>
                ))}
            </nav>
          </div>

          {work && work.reports + work.appeals > 0 && (
            <p className="mb-3">
              <Link href="/admin/community" className={cn(manageAction, "-ms-2 underline underline-offset-4")}>
                <Shield className="size-4" aria-hidden />
                {[work.reports && (work.reports === 1 ? "דיווח אחד" : `${work.reports} דיווחים`), work.appeals && (work.appeals === 1 ? "ערעור אחד" : `${work.appeals} ערעורים`)].filter(Boolean).join(" ו")} {work.reports + work.appeals === 1 ? "מחכה" : "מחכים"} לך
              </Link>
            </p>
          )}
          {(query || lesson) && (
            <p className="mb-3 flex flex-wrap items-center gap-x-3 text-sm">
              {lesson && (
                <span>
                  דיונים על השיעור <Link href={`/tracks/${lesson.path}`} className="font-bold underline underline-offset-4">{lesson.title}</Link>
                </span>
              )}
              {query && (
                <span>
                  תוצאות חיפוש: <b>{query}</b>
                </span>
              )}
              <Link href="/community" className={quietButton}>
                ניקוי
              </Link>
            </p>
          )}

          {rows.length > 0 ? (
            <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>
              {rows.map((t) => (
                <ThreadRow key={t.id} t={t} query={query} />
              ))}
            </ul>
          ) : (
            <div className={cn(sheet, "space-y-4 p-8 text-center")}>
              <p className="text-lg font-bold">{query ? `לא מצאנו דיון על "${query}"` : filter === "waiting" ? "כל השאלות קיבלו תשובה" : filter === "mine" ? "כאן יופיעו דיונים שפתחתם, שהגבתם בהם או שאתם עוקבים אחריהם" : "עוד אין כאן דיונים"}</p>
              {filter !== "waiting" && (
                <Link href={query ? `/community/new?title=${encodeURIComponent(query)}` : newHref} className={buttonClass("primary", "min-h-11")}>
                  {query ? "לשאול את הקהילה" : "פתיחת דיון"}
                </Link>
              )}
            </div>
          )}

          {(page > 1 || more) && (
            <nav aria-label="עמודים" className="mt-4 flex justify-between gap-3">
              {page > 1 ? (
                <Link href={href({ page: page - 1 })} className={buttonClass("secondary", "min-h-11")}>
                  → דיונים חדשים יותר
                </Link>
              ) : (
                <span />
              )}
              {more && (
                <Link href={href({ page: page + 1 })} className={buttonClass("secondary", "min-h-11")}>
                  דיונים ישנים יותר ←
                </Link>
              )}
            </nav>
          )}
          <p className="mt-6 text-sm lg:hidden">
            <Link href="/community/rules" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              כללי הקהילה, ואיך אנחנו מנהלים אותה
            </Link>
          </p>
        </div>

        <aside aria-label="עוד בקהילה" className="hidden space-y-8 lg:sticky lg:top-24 lg:block lg:self-start">
          <nav aria-label="נושאים">
            <p className="mb-2 text-sm font-bold">נושאים</p>
            <ul className="text-sm">
              {[["", "כל הנושאים"] as const, ...topics].map(([value, label]) => {
                const here = (tag ?? "") === value;
                return (
                  <li key={value}>
                    <Link href={href({ tag: value || undefined })} aria-current={here ? "page" : undefined} className={cn("flex min-h-9 items-center justify-between border-s-3 ps-3 hover:text-brand-700 dark:hover:text-brand-300", here ? "border-spark-500 font-bold" : "border-slate-200 dark:border-slate-700")}>
                      {label}
                      <span className="text-slate-600 dark:text-slate-400">{value ? (counts[value] ?? 0) : total}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {open.rows.length > 0 && (
            <AsideLinks title="מחכים לתשובה שלכם">
              {open.rows.map((t) => (
                <li key={t.id}>
                  <Link href={`/community/${t.id}`} className={asideLinkClass}>
                    {t.title}
                  </Link>
                </li>
              ))}
            </AsideLinks>
          )}
          <div className="text-sm leading-6">
            <p className="mb-1 font-bold">כללי הקהילה</p>
            <p className="text-slate-700 dark:text-slate-300">בטיחות קודמת לכול, מכבדים, ולא מפרסמים פרטים אישיים. כל עריכה או הסתרה של מנהל מסומנת.</p>
            <Link href="/community/rules" className="mt-1 inline-block font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
              לכל הכללים
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
