import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { ArticleDoc } from "@electricademy/content";
import { Badge } from "@electricademy/ui";
import { getArticle, listArticles } from "@/lib/edits/catalog";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Mdx, mdxHeadings } from "@/components/Mdx";
import { BodyEditorPage } from "@/components/manage/BodyEditorPage";
import { EditText, inlineField } from "@/components/manage/EditText";
import { ManageRows } from "@/components/manage/ManageRows";
import { Tags } from "@/components/manage/Tags";
import { PageTools } from "@/components/manage/PageTools";
import { Contents } from "@/components/reading/Contents";
import { AsideLinks, asideLinkClass, asideListClass, ReadingPage } from "@/components/reading/ReadingPage";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import { MIN_HEADINGS } from "@/lib/headings";
import { groupByCategory } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { formatDate } from "@/lib/labels";
import { canView, seesHidden, visibleTo } from "@/lib/visibility";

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
  const [headings, others] = await Promise.all([editor ? [] : mdxHeadings(body), listArticles().then(visibleTo)]);
  const admin = !editor && (await seesHidden());
  const more = others.filter((a) => a.slug !== meta.slug).slice(0, 3);
  const contents = headings.length >= (admin ? 1 : MIN_HEADINGS);
  const record = (a: ArticleDoc) => (
    <Link href={`/articles/${a.slug}`} className={asideLinkClass}>
      <span className="block font-semibold">{a.title}</span>
      <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{formatDate(a.date)}</span>
    </Link>
  );
  const moreRows = admin && (
    <ManageRows
      className={asideListClass}
      of={{ type: "pages" }}
      rows={await Promise.all(
        more.map(async (a) => ({
          key: a.slug,
          name: a.title,
          content: record(a),
          edit: await inlineField("article", a.slug, "title", a.title),
          page: a.public ? { kind: "article" as const, id: a.slug } : null,
        })),
      )}
    />
  );
  return (
    <ReadingPage
      back={
        <Link href="/articles" className="text-sm text-brand-700 dark:text-brand-300">
          → כל המאמרים
        </Link>
      }
      meta={
        <>
          {category && <Badge tone="brand">{category.name}</Badge>}
          <Tags kind="article" id={meta.slug} title={meta.title} />
          {formatDate(meta.date)} · {editor ? meta.author : <EditText kind="article" id={meta.slug} field="author">{meta.author}</EditText>}
          <HiddenBadge item={meta} />
        </>
      }
      title={editor ? meta.title : <EditText kind="article" id={meta.slug} field="title">{meta.title}</EditText>}
      summary={editor ? meta.summary : <EditText kind="article" id={meta.slug} field="summary">{meta.summary}</EditText>}
      image={meta.image || undefined}
      imageOf={editor ? undefined : { kind: "article", id: meta.slug }}
      aside={
        (contents || more.length > 0) && (
          <>
            {contents && (
              <Contents
                title="במאמר הזה"
                headings={headings}
                manage={admin ? { kind: "article", id: meta.slug, revision: (await readEdit(editKey("article", meta.slug, "body")))?.revision ?? 0 } : null}
              />
            )}
            {more.length > 0 && (
              <AsideLinks title="עוד מאמרים" list={moreRows || undefined}>
                {more.map((a) => (
                  <li key={a.slug}>{record(a)}</li>
                ))}
              </AsideLinks>
            )}
          </>
        )
      }
    >
      <PageTools kind="article" id={meta.slug} title={meta.title} editor={editor} corner />
      {editor ? <BodyEditorPage kind="article" id={meta.slug} /> : <Mdx source={body} />}
    </ReadingPage>
  );
}
