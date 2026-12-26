import Link from "next/link";
import type { ArticleDoc } from "@electricademy/content";
import { Avatar } from "@/components/community/Avatar";
import { profileHref } from "@/lib/community/profile";
import { writerOf } from "@/lib/writers";
import { PersonName } from "./PersonName";

/** Who wrote the article. `link` leads to their profile; inside a card, which is a link itself, the name is only text. */
export async function Byline({ article, link = false }: { article: ArticleDoc; link?: boolean }) {
  const writer = await writerOf(article);
  if (!writer) return article.author;
  return link ? <PersonName person={writer} className="font-semibold underline underline-offset-4" /> : <bdi>{writer.name}</bdi>;
}

/** Under an article: who wrote it, in their own words. */
export async function AboutWriter({ article }: { article: ArticleDoc }) {
  const writer = await writerOf(article);
  if (!writer) return null;
  return (
    <aside aria-label="על הכותב" className="mt-10 flex items-start gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
      <Avatar person={writer} className="size-14!" />
      <div className="min-w-0">
        <p className="text-sm text-slate-600 dark:text-slate-400">כתיבה</p>
        <p className="text-lg leading-6 font-bold">
          <PersonName person={writer} />
        </p>
        {writer.bio && <p className="mt-1 text-base whitespace-pre-line" dir="auto">{writer.bio}</p>}
        <Link href={profileHref(writer.id)} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
          לפרופיל ולמאמרים נוספים ←
        </Link>
      </div>
    </aside>
  );
}
