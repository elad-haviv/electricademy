import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { Badge, cn } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { When } from "@/components/community/When";
import { HiddenBadge } from "@/components/HiddenBadge";
import { messageHref, repliesText } from "@/lib/community/labels";
import type { ReplyRow, ThreadRow } from "@/lib/community/store";
import type { listArticles } from "@/lib/edits/catalog";
import { COMMUNITY_TAGS, formatDate } from "@/lib/labels";

/**
 * What a person wrote, on their profile. A discussion is led by its title, on a sheet; a reply is led by the person's own
 * words, set as a quotation, so that the two are told apart at a glance. The name is not repeated on the rows.
 */

/** On the profile itself a phone shows fewer rows, so that the replies are not far below the discussions. */
const beyond = (short: boolean, i: number) => short && i >= 3 && "max-lg:hidden";
const row = "relative px-4 py-4 hover:bg-slate-50 has-[a:focus-visible]:bg-slate-50 lg:px-6 lg:py-5 dark:hover:bg-slate-800/50 dark:has-[a:focus-visible]:bg-slate-800/50";
const list = cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800");
const meta = "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400";
const good = "inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-300";

type Of<T> = { items: T[]; short?: boolean; heading?: "h2" | "h3" };

export function Threads({ items, short = false, heading: Heading = "h3" }: Of<ThreadRow>) {
  return (
    <ul className={list}>
      {items.map((t, i) => (
        <li key={t.id} className={cn(row, beyond(short, i), short && i === 2 && "max-lg:border-b-0")}>
          <Heading className="text-base leading-6 font-bold lg:text-lg lg:leading-7">
            <Link href={`/community/${t.id}`} className="line-clamp-2 after:absolute after:inset-0">
              <span dir="auto">{t.title}</span>
            </Link>
          </Heading>
          {t.excerpt && (
            <p className="mt-0.5 line-clamp-2 max-w-3xl text-slate-600 dark:text-slate-300" dir="auto">
              {t.excerpt}
            </p>
          )}
          <div className={meta}>
            <Badge>{COMMUNITY_TAGS[t.tag] ?? t.tag}</Badge>
            {t.solved ? (
              <span className={good}>
                <CheckCircle2 className="size-4" aria-hidden />
                נפתר
              </span>
            ) : (
              t.waiting && t.replies === 0 && <span className="font-semibold text-amber-800 dark:text-amber-300">מחכה לתשובה</span>
            )}
            {t.replies > 0 && <span>{repliesText(t.replies)}</span>}
            <When date={t.createdAt} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Replies({ items, short = false, heading: Heading = "h3" }: Of<ReplyRow>) {
  return (
    <ul className={cn("flex flex-col gap-7", !short && "lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12")}>
      {items.map((r, i) => (
        <li key={r.id} className={cn("group relative border-s-3 ps-4 lg:ps-5", r.helped ? "border-emerald-600 dark:border-emerald-400" : "border-slate-300 dark:border-slate-700", beyond(short, i))}>
          <Heading className="text-sm font-semibold">
            <Link href={messageHref(r.threadId, r.id)} aria-describedby={`reply-${r.id}`} className="text-brand-700 underline-offset-4 group-hover:underline after:absolute after:inset-0 dark:text-brand-300">
              בדיון: <span dir="auto">{r.title}</span>
            </Link>
          </Heading>
          <p id={`reply-${r.id}`} className="mt-1 line-clamp-3 max-w-3xl text-base leading-7 lg:text-[17px]" dir="auto">
            {r.excerpt}
          </p>
          <div className={cn(meta, "mt-1")}>
            {r.helped && (
              <span className={good}>
                <CheckCircle2 className="size-4" aria-hidden />
                התשובה שעזרה
              </span>
            )}
            {r.warned && (
              <span className="inline-flex items-center gap-1 font-semibold text-rose-800 dark:text-rose-300">
                <TriangleAlert className="size-4" aria-hidden />
                יש אזהרת בטיחות
              </span>
            )}
            <When date={r.createdAt} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Articles({ items, heading: Heading = "h3" }: Of<Awaited<ReturnType<typeof listArticles>>[number]>) {
  return (
    <ul className={list}>
      {items.map((a) => (
        <li key={a.slug} className={cn(row, "flex items-center gap-4 lg:gap-6")}>
          {a.image && (
            <div className="relative aspect-[3/2] w-24 shrink-0 self-start overflow-hidden rounded-xl bg-[#0d1a4a] lg:w-44">
              <Image src={a.image} alt="" fill sizes="(min-width: 1024px) 11rem, 6rem" className="object-cover" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Heading className="flex flex-wrap items-center gap-2 text-base leading-6 font-bold lg:text-xl lg:leading-7">
              <Link href={`/articles/${a.slug}`} className="after:absolute after:inset-0">
                {a.title}
              </Link>
              <HiddenBadge item={a} />
            </Heading>
            <p className="mt-0.5 line-clamp-2 max-w-3xl text-slate-600 dark:text-slate-300">{a.summary}</p>
            <p className={meta}>{formatDate(a.date)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
