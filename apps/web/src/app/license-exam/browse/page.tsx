import Link from "next/link";
import type { Metadata } from "next";
import { Search, X } from "lucide-react";
import { buttonClass, cn } from "@electricademy/ui";
import {
  EXAM_LEVELS,
  EXAM_TOPICS,
  isExamLevel,
  loadExamBank,
  questionsForLevel,
  questionText,
  searchKey,
  type ExamTopic,
} from "@electricademy/content";
import { chip } from "@/components/categories/chip";
import { FilterSelect } from "@/components/categories/FilterSelect";
import { PageHead } from "@/components/PageHead";
import { asideColumn, asideGrid, besideAside } from "@/components/reading/columns";
import { BankQuestionCard } from "@/components/license-exam/BankQuestionCard";
import { aiAvailableForCurrentUser } from "@/lib/askAi";
import { LimitNotice } from "@/components/license-exam/LimitNotice";
import { guardExamContent } from "@/lib/contentGuard";
import { getCommentCounts } from "@/lib/examDiscussion";
import { bankSummary, requireExamUser, toClient, topicCountsByLevel } from "@/lib/licenseExam";

export const metadata: Metadata = {
  title: "מאגר שאלות לבחינות רישוי בחשמל",
  description: "עיון וחיפוש בכל שאלות המאגר הרשמי לבחינות הרישוי בחשמל (טכנאים, הנדסאים ומהנדסים), לפי נושא ורישיון.",
  // members-only bank content: keep it out of search engines (robots.ts also disallows the path)
  robots: { index: false, follow: false },
};

// Comment counts come from the database.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type Params = { level?: string; topic?: string; q?: string; page?: string };

export default async function BrowsePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const user = await requireExamUser(`/license-exam/browse?${new URLSearchParams(params as Record<string, string>)}`);
  const bank = loadExamBank();
  const level = isExamLevel(params.level) ? params.level : undefined;
  const topic = params.topic && params.topic in EXAM_TOPICS ? (params.topic as ExamTopic) : undefined;
  const query = (params.q ?? "").trim().slice(0, 100);

  let rows = level ? questionsForLevel(bank, level) : bank.questions;
  if (topic) rows = rows.filter((q) => q.topic === topic);
  if (query) {
    if (/^\d+$/.test(query)) rows = rows.filter((q) => String(q.n) === query || q.serial === query);
    else {
      const words = searchKey(query).split(" ");
      rows = rows.filter((q) => {
        const hay = searchKey(questionText(q));
        return words.every((w) => hay.includes(w));
      });
    }
  }
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number(params.page) || 1, 1), pages);
  const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // each page of questions counts against the daily budget (lib/contentGuard.ts); answers are revealed on demand
  const guard = slice.length ? await guardExamContent(user.id, { view: slice.map((q) => q.n) }) : ({ ok: true } as const);
  const shown = guard.ok ? slice.map((q) => toClient(q)) : [];
  const ai = await aiAvailableForCurrentUser();
  const comments = await getCommentCounts(shown.map((q) => q.n));

  const href = (p: Partial<Params>) => {
    const sp = new URLSearchParams();
    const merged = { level, topic, q: query || undefined, ...p };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, String(v));
    const s = sp.toString();
    return `/license-exam/browse${s ? `?${s}` : ""}`;
  };

  const perTopic = level ? topicCountsByLevel()[level] : bankSummary().perTopic;
  const topics = (Object.keys(EXAM_TOPICS) as ExamTopic[]).filter((t) => perTopic[t] > 0 || t === topic);
  return (
    <>
      <PageHead
        scene="mv"
        crumbs={<Link href="/license-exam">סימולטור בחינות רישוי</Link>}
        title="עיון במאגר השאלות"
        subtitle={`${bank.meta.count.toLocaleString("he-IL")} שאלות, גרסה ${bank.meta.version} של המאגר הרשמי.`}
      >
        <form action="/license-exam/browse" role="search" className="relative">
          {level && <input type="hidden" name="level" value={level} />}
          {topic && <input type="hidden" name="topic" value={topic} />}
          <input
            name="q"
            key={query}
            defaultValue={query}
            maxLength={100}
            type="search"
            aria-label="חיפוש במאגר"
            placeholder="מילים, מספר שאלה או קוד"
            className="min-h-12 w-full rounded-xl bg-slate-950 ps-4 pe-13 text-white placeholder:text-slate-400 field-line"
          />
          <button aria-label="חיפוש" className="absolute end-0 top-0 grid size-12 place-items-center">
            <Search className="size-5" aria-hidden />
          </button>
        </form>
      </PageHead>

      <div className={cn("mt-8", asideGrid)}>
        <nav aria-label="נושאים" className={asideColumn}>
          <div>
            <p className="mb-2 font-bold">נושאים</p>
            <ul className="border-s border-slate-300 dark:border-slate-700">
              {[undefined, ...topics].map((t) => (
                <li key={t ?? "all"}>
                  <Link
                    href={href({ topic: t })}
                    prefetch={false}
                    aria-current={t === topic ? "true" : undefined}
                    className={cn(
                      "-ms-px flex min-h-10 items-center justify-between gap-2 border-s-3 ps-3 text-sm",
                      t === topic ? "border-brand-600 font-bold dark:border-brand-400" : "border-transparent text-slate-700 hover:border-slate-500 dark:text-slate-300",
                    )}
                  >
                    {t ? EXAM_TOPICS[t].title : "כל הנושאים"}
                    {t && <span className="tabular-nums">{perTopic[t]}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <div className={cn(besideAside, "space-y-5")}>
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="סינון לפי רישיון"
              value={level ?? "all"}
              options={[{ key: "all", name: "כל הרישיונות", href: href({ level: undefined }) }, ...Object.entries(EXAM_LEVELS).map(([id, l]) => ({ key: id, name: l.title, href: href({ level: id }) }))]}
            />
            <div className="max-w-full lg:hidden">
              <FilterSelect
                label="סינון לפי נושא"
                value={topic ?? "all"}
                options={[{ key: "all", name: "כל הנושאים", href: href({ topic: undefined }) }, ...topics.map((t) => ({ key: t, name: EXAM_TOPICS[t].title, href: href({ topic: t }) }))]}
              />
            </div>
            {query && (
              <Link href={href({ q: undefined })} className={cn(chip(false), "gap-1.5")}>
                {query} <X className="size-4" aria-hidden />
                <span className="sr-only">ניקוי החיפוש</span>
              </Link>
            )}
            <p className="text-slate-600 dark:text-slate-400">
              {rows.length.toLocaleString("he-IL")} שאלות{rows.length > PAGE_SIZE && ` · עמוד ${page} מתוך ${pages}`}
            </p>
            {rows.length > 0 && topic && (
              <Link href={`/license-exam/practice?topic=${topic}`} className={buttonClass("primary", "ms-auto")}>
                לתרגל את הנושא הזה
              </Link>
            )}
          </div>

      <div className="space-y-4">
        {shown.map((q) => (
          <BankQuestionCard key={q.n} q={q} comments={comments[q.n]} aiEnabled={ai} />
        ))}
        {!guard.ok && <LimitNotice notice={guard} />}
        {guard.ok && shown.length === 0 && <p className="text-slate-600 dark:text-slate-400">לא נמצאו שאלות. נסו חיפוש אחר.</p>}
      </div>

      {pages > 1 && (
        <nav aria-label="עמודים" className="flex flex-wrap items-center justify-center gap-1">
          {page > 1 && (
            <Link href={href({ page: String(page - 1) })} prefetch={false} className={buttonClass("secondary")}>
              → הקודם
            </Link>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2)
            .map((p, i, arr) => (
              <span key={p} className="flex items-center gap-1">
                {i > 0 && p - arr[i - 1]! > 1 && <span aria-hidden>…</span>}
                <Link
                  href={href({ page: String(p) })}
                  prefetch={false}
                  aria-current={p === page ? "page" : undefined}
                  className={cn("grid size-9 place-items-center rounded-lg text-sm tabular-nums", p === page ? "bg-brand-600 text-white" : "")}
                >
                  {p}
                </Link>
              </span>
            ))}
          {page < pages && (
            <Link href={href({ page: String(page + 1) })} prefetch={false} className={buttonClass("secondary")}>
              הבא ←
            </Link>
          )}
        </nav>
      )}
        </div>
      </div>
    </>
  );
}
