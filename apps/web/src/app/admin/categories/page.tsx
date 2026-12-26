import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SectionHeading } from "@electricademy/ui";

import { CategoryChips } from "@/components/categories/CategoryChips";
import { CategoryEditor } from "@/components/categories/CategoryEditor";
import { groupByCategory, homeItems, OTHER_ID } from "@/lib/categories";
import { readLayout } from "@/lib/categoryStore";
import { getTracks, listArticles } from "@/lib/edits/catalog";
import { canManage } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return (await canManage()) ? { title: "עריכת קטגוריות", robots: { index: false } } : {};
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  if (!(await canManage())) notFound();
  const kind = (await searchParams).kind === "articles" ? "articles" : "tracks";
  const { layout, revision } = await readLayout(kind);
  const items = (kind === "tracks" ? await getTracks() : await listArticles()).map((i) => ({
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
            {kind === "tracks" ? "לעמוד מסלולי הלימוד" : "לעמוד המאמרים"}
          </Link>
        }
      />
      <CategoryChips
        label="מה עורכים"
        options={[
          { key: "tracks", name: "מסלולי לימוד", href: "/admin/categories", active: kind === "tracks" },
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
