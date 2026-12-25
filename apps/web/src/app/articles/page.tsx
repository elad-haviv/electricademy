import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, buttonClass, Card, SectionHeading } from "@electricademy/ui";
import { listArticles } from "@/lib/edits/catalog";
import { CardLink, EditText, SiteText } from "@/components/manage/EditText";
import { ItemTools } from "@/components/manage/ItemTools";
import { HiddenBadge } from "@/components/HiddenBadge";
import { NewArticle } from "@/components/manage/NewArticle";
import { CategoryChips } from "@/components/categories/CategoryChips";
import { groupByCategory } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { formatDate } from "@/lib/labels";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מאמרים וחדשות" };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [admin, all, layout, search] = await Promise.all([seesHidden(), listArticles().then(visibleTo), getLayout("articles"), searchParams]);
  const groups = groupByCategory("articles", layout, all).filter((g) => g.items.length > 0);
  const selected = groups.find((g) => g.id === search.category);
  // the newest first, in a category too
  const articles = selected ? all.filter((a) => selected.items.includes(a)) : all;
  const categoryName = new Map(groups.flatMap((g) => g.items.map((a) => [a.slug, g.name])));
  return (
    <>
      <SectionHeading
        level={1}
        title={<SiteText k="articles.title" />}
        subtitle={<SiteText k="articles.intro" />}
        action={
          <a href="/articles/rss.xml" className="text-sm text-brand-700 dark:text-brand-300">
            RSS
          </a>
        }
      />
      {admin && (
        <div className="mb-4 flex flex-wrap gap-2">
          <NewArticle categories={layout.categories.map((c) => ({ id: c.id, name: c.name }))} />
          <Link href="/admin/categories?kind=articles" className={buttonClass("secondary")}>
            עריכת קטגוריות
          </Link>
        </div>
      )}
      <CategoryChips
        label="סינון לפי קטגוריה"
        options={[
          { key: "all", name: "כל המאמרים", count: all.length, href: "/articles", active: !selected },
          ...groups.map((g) => ({ key: g.id, name: g.name, count: g.items.length, href: `/articles?category=${g.id}`, active: g === selected })),
        ]}
      />
      <div className="grid items-start gap-4 md:grid-cols-2">
        {articles.map((a) => (
          <div key={a.slug} className="relative h-full">
          <CardLink href={`/articles/${a.slug}`} label={a.title}>
            <Card className="h-full overflow-hidden transition hover:ring-brand-400">
              {a.image && (
                <div className="relative -mx-5 -mt-5 mb-4 aspect-[3/2] bg-[#0d1a4a]">
                  <Image src={a.image} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover" />
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Badge tone="brand">{categoryName.get(a.slug)}</Badge>
                {formatDate(a.date)}
                <HiddenBadge item={a} />
              </div>
              <h2 className="mt-2 text-lg font-bold"><EditText kind="article" id={a.slug} field="title">{a.title}</EditText></h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400"><EditText kind="article" id={a.slug} field="summary">{a.summary}</EditText></p>
            </Card>
          </CardLink>
          <ItemTools kind="article" id={a.slug} title={a.title} className="absolute end-3 top-3 z-10" />
          </div>
        ))}
      </div>
    </>
  );
}
