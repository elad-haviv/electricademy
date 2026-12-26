import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Card, cn } from "@electricademy/ui";
import { PageBanner } from "@/components/PageBanner";
import { countReadyLessons, FINISH_MODULE, type Track } from "@electricademy/content";
import { CourseCard } from "@/components/courses/CourseCard";
import { CategoryChips } from "@/components/categories/CategoryChips";
import { groupByCategory } from "@/lib/categories";
import { categoryFields, getLayout } from "@/lib/categoryStore";
import { getLevels } from "@/lib/levelStore";
import { LevelPicker } from "@/components/manage/LevelPicker";
import { TrackLevel } from "@/components/manage/TrackLevel";
import { PencilText } from "@/components/manage/PencilText";
import { getCourses, getTracks, hasOwnTier, siteImage } from "@/lib/edits/catalog";
import { CardLink, EditText, SiteText } from "@/components/manage/EditText";
import { ManageLink } from "@/components/manage/ManageLink";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { HiddenBadge } from "@/components/HiddenBadge";
import { lessonCountText } from "@/lib/lessonCount";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מסלולי לימוד" };

type Search = { category?: string; tier?: string; level?: string; sort?: string };

/** Without the sort the tracks stand by category. */
const SORTS = [
  { key: undefined, name: "לפי קטגוריה" },
  { key: "easy", name: "מהקל למתקדם" },
  { key: "hard", name: "מהמתקדם לקל" },
];

export default async function TracksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [admin, visible, courses, layout, { levels, of }, search] = await Promise.all([seesHidden(), getTracks().then(visibleTo), getCourses().then(visibleTo), getLayout("tracks"), getLevels(), searchParams]);
  const tier = search.tier === "free" || search.tier === "pro" ? search.tier : undefined;
  const level = levels.find((l) => l.id === search.level)?.id;
  const sort = SORTS.find((o) => o.key === search.sort)?.key;
  // the owner sees a category that is still empty; it is there to be filled
  const categories = groupByCategory("tracks", layout, visible).filter((g) => admin || g.items.length > 0);
  const category = categories.find((g) => g.id === search.category)?.id;
  const href = (change: Search) => {
    const query = new URLSearchParams(Object.entries({ category, tier, level, sort, ...change }).filter((e): e is [string, string] => Boolean(e[1]))).toString();
    return query ? `/tracks?${query}` : "/tracks";
  };

  // each row of filters counts what the other rows leave
  const ofTier = (t: Track) => !tier || t.tier === tier;
  const byCategory = categories.map((g) => ({ ...g, items: g.items.filter((t) => ofTier(t) && (!level || of.get(t.slug) === level)) }));
  const inCategory = categories.filter((g) => !category || g.id === category).flatMap((g) => g.items).filter(ofTier);
  const byLevel = levels.map((l) => ({ ...l, count: inCategory.filter((t) => of.get(t.slug) === l.id).length }));

  const chosen = byCategory.filter((g) => !category || g.id === category);
  const tracks = chosen.flatMap((g) => g.items);
  const steps = sort === "hard" ? [...levels].reverse() : levels;
  const groups = (
    sort
      ? [...steps.map((l) => ({ id: l.id, name: l.name, items: tracks.filter((t) => of.get(t.slug) === l.id) })), { id: "no-level", name: "בלי רמה", items: tracks.filter((t) => !of.has(t.slug)) }]
      : chosen
  ).filter((g) => g.items.length > 0);
  const fields = admin ? await categoryFields("tracks") : null;
  return (
    <>
      <PageBanner title={<SiteText k="tracks.title" />} subtitle={<SiteText k="tracks.intro" />} image={await siteImage("tracks")} imageOf={{ kind: "banner", id: "tracks" }} />
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-4">
      <CategoryChips
        label="סינון לפי מחיר"
        options={[
          { key: "all", name: "חינם ו-Pro", href: href({ tier: undefined }), active: !tier },
          { key: "free", name: "חינם", href: href({ tier: "free" }), active: tier === "free" },
          { key: "pro", name: "Pro", href: href({ tier: "pro" }), active: tier === "pro" },
        ]}
      />
      {admin && (
        <div className="ms-auto mb-4">
          <ManageLink href="/admin/categories">ניהול קטגוריות ודף הבית</ManageLink>
        </div>
      )}
      </div>
      {(admin || levels.length > 0) && (
        <div className="flex items-start gap-1">
          <CategoryChips
            label="סינון לפי רמת קושי"
            options={[
              { key: "all", name: "כל הרמות", count: inCategory.length, href: href({ level: undefined }), active: !level },
              ...byLevel.filter((l) => l.count > 0 || l.id === level).map((l) => ({ key: l.id, name: l.name, count: l.count, href: href({ level: l.id }), active: l.id === level })),
            ]}
          />
          {admin && <LevelPicker levels={levels} />}
        </div>
      )}
      <CategoryChips
        label="סינון לפי קטגוריה"
        manage={fields && { kind: "tracks", fields, totals: Object.fromEntries(categories.map((g) => [g.id, g.items.length])) }}
        options={[
          { key: "all", name: "כל הקטגוריות", count: byCategory.reduce((n, g) => n + g.items.length, 0), href: href({ category: undefined }), active: !category },
          ...byCategory.filter((g, i) => g.items.length > 0 || g.id === category || categories[i]!.items.length === 0).map((g) => ({ key: g.id, name: g.name, count: g.items.length, href: href({ category: g.id }), active: g.id === category })),
        ]}
      />
      <nav aria-labelledby="sort-label" className="flex flex-wrap items-center gap-x-4 text-sm">
        <span id="sort-label" className="text-slate-600 dark:text-slate-400">סידור:</span>
        {SORTS.map((o) => (
          <Link
            key={o.name}
            href={href({ sort: o.key })}
            scroll={false}
            aria-current={o.key === sort ? "true" : undefined}
            className={cn("py-2 font-bold underline-offset-8", o.key === sort ? "underline decoration-2" : "text-slate-600 hover:underline dark:text-slate-400")}
          >
            {o.name}
          </Link>
        ))}
      </nav>
      {groups.length === 0 && categories.find((g) => g.id === category)?.items.length === 0 ? (
        <p className="mt-8">עוד אין מסלולים בקטגוריה הזאת. משייכים אליה מסלול דרך &quot;ניהול קטגוריות&quot;.</p>
      ) : groups.length === 0 && (
        <p className="mt-8">
          אין מסלולים שמתאימים לכל הסינונים יחד. <Link href="/tracks" className="font-bold text-brand-700 underline dark:text-brand-300">לכל המסלולים</Link>
        </p>
      )}
      <div className="mt-8 space-y-10">
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className="mb-4 text-2xl font-black">
              {!sort && fields?.[g.id] ? <PencilText field={fields[g.id]!}>{g.name}</PencilText> : g.name}
            </h2>
            <ul className="grid gap-4 lg:grid-cols-2">
              {g.items.map((t) => (
                <li key={t.slug} className="relative">
                  <CardLink href={`/tracks/${t.slug}`} label={t.title}>
                    <Card className="flex h-full items-start gap-4 transition hover:ring-brand-400">
                      <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#0d1a4a] sm:w-32">
                        {t.image && <Image src={t.image} alt="" fill sizes="128px" className="object-cover" />}
                      </span>
                      <div className="flex-1 has-[[data-pencil]]:pe-8">
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-400"><TrackLevel slug={t.slug} title={t.title} /></p>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold"><EditText kind="track" id={t.slug} field="title">{t.title}</EditText></h3>
                          <Tags kind="track" id={t.slug} title={t.title} tier={t.tier} ownTier={hasOwnTier(t)} />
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
      {!category && !tier && !level && !sort && courses.length > 0 && (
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
