import Link from "next/link";
import { asideLinkClass, AsideLinks } from "@/components/reading/ReadingPage";
import { repliesText } from "@/lib/community/labels";
import type { findBeside, ThreadLink } from "@/lib/community/store";
import { When } from "./When";

const links = (rows: ThreadLink[]) =>
  rows.map((t) => (
    <li key={t.id}>
      <Link href={`/community/${t.id}`} className={asideLinkClass}>
        <span className="line-clamp-2 leading-6" dir="auto">
          {t.title}
        </span>
        <span className="mt-0.5 block text-[13px] text-slate-600 dark:text-slate-400">
          {repliesText(t.replies)} · <When date={t.createdAt} />
        </span>
      </Link>
    </li>
  ));

/** Where to go on from a discussion: what is like it, and what is new in its topic. */
export function BesideThread({ similar, newest, everywhere, tag, topic }: Awaited<ReturnType<typeof findBeside>> & { tag: string; topic: string }) {
  return (
    <>
      {similar.length > 0 && <AsideLinks title="דיונים קשורים">{links(similar)}</AsideLinks>}
      {newest.length > 0 && (
        <div>
          <AsideLinks title={everywhere ? "חדש בקהילה" : `חדש בנושא "${topic}"`}>{links(newest)}</AsideLinks>
          <Link href={everywhere ? "/community" : `/community?tag=${tag}`} className="mt-1 inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-4 md:min-h-8 dark:text-brand-300">
            {everywhere ? "לכל הדיונים" : "לכל הדיונים בנושא"}
          </Link>
        </div>
      )}
    </>
  );
}
