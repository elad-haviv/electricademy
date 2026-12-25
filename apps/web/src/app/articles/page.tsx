import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card, SectionHeading } from "@electricademy/ui";
import { ARTICLE_CATEGORIES, listArticles } from "@electricademy/content";
import { HiddenBadge } from "@/components/HiddenBadge";
import { formatDate } from "@/lib/labels";
import { visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מאמרים וחדשות" };

export default async function ArticlesPage() {
  const articles = await visibleTo(listArticles());
  return (
    <>
      <SectionHeading
        level={1}
        title="מאמרים וחדשות"
        subtitle="מערכות הספק, תקנות, מתקנים וחידושים בעולם החשמל."
        action={
          <a href="/articles/rss.xml" className="text-sm text-brand-700 dark:text-brand-300">
            RSS
          </a>
        }
      />
      <div className="grid items-start gap-4 md:grid-cols-2">
        {articles.map((a) => (
          <Link key={a.slug} href={`/articles/${a.slug}`}>
            <Card className="h-full overflow-hidden transition hover:ring-brand-400">
              {a.image && (
                <div className="relative -mx-5 -mt-5 mb-4 aspect-[3/2] bg-[#0d1a4a]">
                  <Image src={a.image} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover" />
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Badge tone="brand">{ARTICLE_CATEGORIES[a.category] ?? a.category}</Badge>
                {formatDate(a.date)}
                <HiddenBadge item={a} />
              </div>
              <h2 className="mt-2 text-lg font-bold">{a.title}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{a.summary}</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
