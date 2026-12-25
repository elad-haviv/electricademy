import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SectionHeading } from "@electricademy/ui";
import { listArticles, TRACKS } from "@electricademy/content";
import { CategoryChips } from "@/components/categories/CategoryChips";
import { CategoryEditor } from "@/components/categories/CategoryEditor";
import { groupByCategory, homeItems, OTHER_ID } from "@/lib/categories";
import { readLayout } from "@/lib/categoryStore";
import { isAdmin } from "@/lib/visibility";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return (await isAdmin()) ? { title: "עריכת קטגוריות", robots: { index: false } } : {};
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  if (!(await isAdmin())) notFound();
  const kind = (await searchParams).kind === "articles" ? "articles" : "tracks";
  const { layout, revision } = await readLayout(kind);
  const items = (kind === "tracks" ? TRACKS : listArticles()).map((i) => ({
    slug: i.slug,
    title: i.title,
    public: i.public,
    category: "category" in i ? i.category : undefined,
  }));
  const groups = groupByCategory(kind, layout, items);
  const slugs = (id: string) => groups.find((g) => g.id === id)?.items.map((i) => i.slug) ?? [];
  return (
    <>
      <SectionHeading
        level={1}
        title="עריכת קטגוריות"
        subtitle="רק מנהלי האתר רואים את העמוד הזה. קטגוריה שאין בה תוכן ציבורי לא מוצגת למבקרים."
        action={
          <Link href={`/${kind}`} className="text-sm font-bold text-brand-700 dark:text-brand-300">
            {kind === "tracks" ? "לעמוד המסלולים" : "לעמוד המאמרים"}
          </Link>
        }
      />
      <CategoryChips
        label="מה עורכים"
        options={[
          { key: "tracks", name: "מסלולים", href: "/admin/categories", active: kind === "tracks" },
          { key: "articles", name: "מאמרים", href: "/admin/categories?kind=articles", active: kind === "articles" },
        ]}
      />
      <CategoryEditor
        key={kind}
        kind={kind}
        items={items}
        revision={revision}
        initial={{
          categories: layout.categories.map((c) => ({ id: c.id, name: c.name, items: slugs(c.id) })),
          none: slugs(OTHER_ID),
          home: homeItems(layout, items).map((i) => i.slug),
        }}
      />
    </>
  );
}
