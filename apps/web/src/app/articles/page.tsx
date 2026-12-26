import Image from "next/image";
import type { Metadata } from "next";
import { Rss } from "lucide-react";
import { Badge, Card, cn, SectionHeading } from "@electricademy/ui";
import { listArticles } from "@/lib/edits/catalog";
import { CardLink, EditText, SiteText } from "@/components/manage/EditText";
import { ManageLink } from "@/components/manage/ManageLink";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { HiddenBadge } from "@/components/HiddenBadge";
import { NewArticle } from "@/components/manage/NewArticle";
import { CategoryChips } from "@/components/categories/CategoryChips";
import { groupByCategory } from "@/lib/categories";
import { categoryFields, getLayout } from "@/lib/categoryStore";
import { formatDate } from "@/lib/labels";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מאמרים וחדשות" };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [admin, all, layout, search] = await Promise.all([seesHidden(), listArticles().then(visibleTo), getLayout("articles"), searchParams]);
  // the owner sees a category that is still empty; it is there to be filled
  const groups = groupByCategory("articles", layout, all).filter((g) => admin || g.items.length > 0);
  const selected = groups.find((g) => g.id === search.category);
  // the newest first, in a category too
  const articles = selected ? all.filter((a) => selected.items.includes(a)) : all;
  // an article with a picture takes a whole row; one that is left with no neighbour does too, so that no hole stays beside it
  const alone = new Set(
    articles.filter((a, i) => {
      if (a.image || (i > 0 && !articles[i - 1]!.image)) return false;
      const next = articles.findIndex((b, j) => j > i && b.image);
      return ((next < 0 ? articles.length : next) - i) % 2 === 1;
    }),
  );
  const categoryName = new Map(groups.flatMap((g) => g.items.map((a) => [a.slug, g.name])));
  return (
    <>
      <SectionHeading
        level={1}
        title={<SiteText k="articles.title" />}
        subtitle={<SiteText k="articles.intro" />}
        action={
          <a
            href="/articles/rss.xml"
            title="עדכוני RSS על מאמרים חדשים"
            aria-label="עדכוני RSS על מאמרים חדשים"
            className="-mx-2.5 grid size-11 place-items-center rounded-xl text-orange-600 transition hover:bg-orange-100 dark:text-orange-400 dark:hover:bg-orange-950"
          >
            <Rss className="size-6" aria-hidden />
          </a>
        }
      />
      {/* the owner's buttons at the left end of the categories' row, above it when there is no room */}
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-4">
        <CategoryChips
          label="סינון לפי קטגוריה"
          manage={admin ? { kind: "articles", fields: await categoryFields("articles") } : null}
          options={[
            { key: "all", name: "כל המאמרים", count: all.length, href: "/articles", active: !selected },
            ...groups.map((g) => ({ key: g.id, name: g.name, count: g.items.length, href: `/articles?category=${g.id}`, active: g === selected })),
          ]}
        />
        {admin && (
          <div className="ms-auto mb-4 flex flex-wrap gap-2">
            <NewArticle categories={layout.categories.map((c) => ({ id: c.id, name: c.name }))} />
            <ManageLink href="/admin/categories?kind=articles">ניהול קטגוריות</ManageLink>
          </div>
        )}
      </div>
      {selected?.items.length === 0 && <p>עוד אין מאמרים בקטגוריה הזאת. משייכים אליה מאמר דרך &quot;ניהול קטגוריות&quot;.</p>}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {articles.map((a) => (
          <div key={a.slug} className={cn("relative h-full", (a.image || alone.has(a)) && "lg:col-span-2")}>
          <CardLink href={`/articles/${a.slug}`} label={a.title}>
            <Card className={cn("h-full overflow-hidden transition hover:ring-brand-400", a.image && "lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-8")}>
              {a.image && (
                <div className="relative -mx-5 -mt-5 mb-4 aspect-[3/2] bg-[#0d1a4a] lg:order-last lg:-my-5 lg:ms-0">
                  <Image src={a.image} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover" />
                </div>
              )}
              <div className={cn(a.image && "lg:self-center lg:ps-5")}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 has-[[data-tag-tool]]:pe-8 dark:text-slate-400">
                <Badge tone="brand">{categoryName.get(a.slug)}</Badge>
                <Tags kind="article" id={a.slug} title={a.title} />
                {formatDate(a.date)}
                <HiddenBadge item={a} />
              </div>
              <h2 className={cn("mt-2 text-lg font-bold", a.image && "lg:text-2xl")}><EditText kind="article" id={a.slug} field="title">{a.title}</EditText></h2>
              <p className={cn("mt-1 text-sm text-slate-600 dark:text-slate-400", a.image && "lg:mt-2 lg:text-base")}><EditText kind="article" id={a.slug} field="summary">{a.summary}</EditText></p>
              </div>
            </Card>
          </CardLink>
          <ItemTools kind="article" id={a.slug} title={a.title} onImage={Boolean(a.image)} className="absolute end-3 top-3 z-10" />
          </div>
        ))}
      </div>
    </>
  );
}
