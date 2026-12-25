import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { PageBanner } from "@/components/PageBanner";
import { countReadyLessons, FINISH_MODULE } from "@electricademy/content";
import { CourseCard } from "@/components/courses/CourseCard";
import { CategoryChips } from "@/components/categories/CategoryChips";
import { groupByCategory } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { getCourses, getTracks } from "@/lib/edits/catalog";
import { CardLink, EditText, SiteText } from "@/components/manage/EditText";
import { ItemTools } from "@/components/manage/ItemTools";
import { HiddenBadge } from "@/components/HiddenBadge";
import { lessonCountText } from "@/lib/lessonCount";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מסלולי לימוד" };

type Search = { category?: string; tier?: string };

function tracksHref({ category, tier }: Search): string {
  const query = new URLSearchParams({ ...(category && { category }), ...(tier && { tier }) }).toString();
  return query ? `/tracks?${query}` : "/tracks";
}

export default async function TracksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [admin, visible, courses, layout, search] = await Promise.all([seesHidden(), getTracks().then(visibleTo), getCourses().then(visibleTo), getLayout("tracks"), searchParams]);
  const tier = search.tier === "free" || search.tier === "pro" ? search.tier : undefined;
  const tracks = tier ? visible.filter((t) => t.tier === tier) : visible;
  const all = groupByCategory("tracks", layout, tracks).filter((g) => g.items.length > 0);
  const category = all.find((g) => g.id === search.category)?.id;
  const groups = category ? all.filter((g) => g.id === category) : all;
  return (
    <>
      <PageBanner title={<SiteText k="tracks.title" />} subtitle={<SiteText k="tracks.intro" />} image="/images/tracks/academic.webp" />
      {admin && (
        <Link href="/admin/categories" className={buttonClass("secondary", "mb-4")}>
          עריכת קטגוריות ודף הבית
        </Link>
      )}
      <CategoryChips
        label="סינון לפי מחיר"
        options={[
          { key: "all", name: "חינם ו-Pro", href: tracksHref({ category }), active: !tier },
          { key: "free", name: "חינם", href: tracksHref({ category, tier: "free" }), active: tier === "free" },
          { key: "pro", name: "Pro", href: tracksHref({ category, tier: "pro" }), active: tier === "pro" },
        ]}
      />
      <CategoryChips
        label="סינון לפי קטגוריה"
        options={[
          { key: "all", name: "כל הקטגוריות", count: tracks.length, href: tracksHref({ tier }), active: !category },
          ...all.map((g) => ({ key: g.id, name: g.name, count: g.items.length, href: tracksHref({ category: g.id, tier }), active: g.id === category })),
        ]}
      />
      <div className="mt-8 space-y-10">
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`category-${g.id}`}>
            <h2 id={`category-${g.id}`} className="mb-4 text-2xl font-black">
              {g.name}
            </h2>
            <ul className="grid gap-4 lg:grid-cols-2">
              {g.items.map((t) => (
                <li key={t.slug} className="relative">
                  <CardLink href={`/tracks/${t.slug}`} label={t.title}>
                    <Card className="flex h-full items-start gap-4 transition hover:ring-brand-400">
                      <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#0d1a4a] sm:w-32">
                        <Image src={t.image} alt="" fill sizes="128px" className="object-cover" />
                      </span>
                      <div className="flex-1 has-[[data-inline-text]]:pe-12">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold"><EditText kind="track" id={t.slug} field="title">{t.title}</EditText></h3>
                          {t.tier === "pro" ? <Badge tone="pro">Pro</Badge> : <Badge tone="success">חינם</Badge>}
                          <HiddenBadge item={t} />
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400"><EditText kind="track" id={t.slug} field="description">{t.description}</EditText></p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {t.course ? `${t.modules.filter((m) => m.slug !== FINISH_MODULE).length} פרקים` : `${t.modules.length} מודולים`} · {lessonCountText(t.modules.reduce((n, m) => n + m.lessons.length, 0), countReadyLessons(t, admin))} · <EditText kind="track" id={t.slug} field="audience">{t.audience}</EditText>
                        </p>
                      </div>
                    </Card>
                  </CardLink>
                  <ItemTools kind="track" id={t.slug} title={t.title} className="absolute end-3 top-3 z-10" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {!category && !tier && courses.length > 0 && (
        <section className="mt-10 space-y-4">
          <div>
            <h2 className="text-2xl font-black">קורסים</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">קורסים שלמים ועצמאיים, מהפרק הראשון ועד מבחן גמר.</p>
          </div>
          {courses.map((c) => (
            <CourseCard key={c.slug} course={c} />
          ))}
        </section>
      )}
    </>
  );
}
