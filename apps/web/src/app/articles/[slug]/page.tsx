import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Badge } from "@electricademy/ui";
import { getArticle } from "@/lib/edits/catalog";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Mdx } from "@/components/Mdx";
import { BodyEditorPage } from "@/components/manage/BodyEditorPage";
import { EditText } from "@/components/manage/EditText";
import { PageTools } from "@/components/manage/PageTools";
import { groupByCategory } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { formatDate } from "@/lib/labels";
import { canView, seesHidden } from "@/lib/visibility";

// Admins also see articles that are not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article || !(await canView(article.meta))) return {};
  return { title: article.meta.title, description: article.meta.summary };
}

export default async function ArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ edit?: string }> }) {
  const article = await getArticle((await params).slug);
  if (!article || !(await canView(article.meta))) notFound();
  const { meta, body } = article;
  const editor = (await searchParams).edit === "1" && (await seesHidden());
  const category = groupByCategory("articles", await getLayout("articles"), [meta]).find((g) => g.items.length > 0);
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/articles" className="text-sm text-brand-700 dark:text-brand-300">
        → כל המאמרים
      </Link>
      <div className="mt-4 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        {category && <Badge tone="brand">{category.name}</Badge>}
        {formatDate(meta.date)} · {editor ? meta.author : <EditText kind="article" id={meta.slug} field="author">{meta.author}</EditText>}
        <HiddenBadge item={meta} />
      </div>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{editor ? meta.title : <EditText kind="article" id={meta.slug} field="title">{meta.title}</EditText>}</h1>
      <PageTools kind="article" id={meta.slug} title={meta.title} editor={editor} />
      <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">{editor ? meta.summary : <EditText kind="article" id={meta.slug} field="summary">{meta.summary}</EditText>}</p>
      <div className="mt-8">
        {editor ? <BodyEditorPage kind="article" id={meta.slug} /> : <Mdx source={body} />}
      </div>
    </article>
  );
}
