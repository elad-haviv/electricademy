import Link from "next/link";
import type { Metadata } from "next";
import { PageBanner } from "@/components/PageBanner";
import { type Track } from "@electricademy/content";
import { CourseCard } from "@/components/courses/CourseCard";
import { FilterSelect } from "@/components/categories/FilterSelect";
import { groupByCategory, OTHER_ID } from "@/lib/categories";
import { categoryFields, getLayout } from "@/lib/categoryStore";
import { getLevels } from "@/lib/levelStore";
import { TrackCard, trackGrid } from "@/components/tracks/TrackCard";
import { ListMenu } from "@/components/manage/ListMenu";
import { PencilText } from "@/components/manage/PencilText";
import { getCourses, getTracks, siteImage } from "@/lib/edits/catalog";
import { SiteText } from "@/components/manage/EditText";
import { ManageLink } from "@/components/manage/ManageLink";
import { byDay } from "@/lib/trackOrder";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מסלולי לימוד" };

type Search = { category?: string; tier?: string; level?: string; sort?: string };

/** Without the sort the tracks stand by category. */
const SORTS = [
  { key: undefined, name: "סידור לפי קטגוריה" },
  { key: "easy", name: "מהקל למתקדם" },
  { key: "hard", name: "מהמתקדם לקל" },
  { key: "new", name: "מהחדש לישן" },
  { key: "old", name: "מהישן לחדש" },
];

/** What a visitor gets: only the options that have tracks. */
const asSelect = (filter: { label: string; value: string | null; all: { name: string; href: string } }, items: { id: string; name: string; count: number; href: string }[]) => ({
  label: filter.label,
  value: filter.value ?? "all",
  options: [{ key: "all", ...filter.all }, ...items.filter((i) => i.count > 0 || i.id === filter.value).map((i) => ({ key: i.id, name: i.name, count: i.count, href: i.href }))],
});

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
  const byLevel = levels.map((l) => ({ ...l, total: l.count, count: inCategory.filter((t) => of.get(t.slug) === l.id).length }));

  const chosen = byCategory.filter((g) => !category || g.id === category);
  const tracks = chosen.flatMap((g) => g.items);
  const steps = sort === "hard" ? [...levels].reverse() : levels;
  const groups = (
    sort === "new" || sort === "old"
      ? byDay(tracks, sort)
      : sort
        ? [...steps.map((l) => ({ id: l.id, name: l.name, items: tracks.filter((t) => of.get(t.slug) === l.id) })), { id: "no-level", name: "בלי רמה", items: tracks.filter((t) => !of.has(t.slug)) }]
        : chosen
  ).filter((g) => g.items.length > 0);
  const categoryItems = byCategory.map((g, i) => ({ id: g.id, name: g.name, count: g.items.length, total: categories[i]!.items.length, href: href({ category: g.id }), fixed: g.id === OTHER_ID }));
  const categoryFilter = { label: "סינון לפי קטגוריה", value: category ?? null, all: { name: `כל הקטגוריות (${byCategory.reduce((n, g) => n + g.items.length, 0)})`, href: href({ category: undefined }) } };
  const levelItems = byLevel.map((l) => ({ id: l.id, name: l.name, count: l.count, total: l.total, href: href({ level: l.id }) }));
  const levelFilter = { label: "סינון לפי רמת קושי", value: level ?? null, all: { name: `כל הרמות (${inCategory.length})`, href: href({ level: undefined }) } };
  const fields = admin ? await categoryFields("tracks") : null;
  return (
    <>
      <PageBanner title={<SiteText k="tracks.title" />} subtitle={<SiteText k="tracks.intro" />} image={await siteImage("tracks")} imageOf={{ kind: "banner", id: "tracks" }} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {admin ? <ListMenu list="tracks" items={categoryItems} filter={categoryFilter} /> : <FilterSelect {...asSelect(categoryFilter, categoryItems)} />}
        {admin ? <ListMenu list="levels" items={levelItems} filter={levelFilter} /> : levels.length > 0 && <FilterSelect {...asSelect(levelFilter, levelItems)} />}
        <FilterSelect
          label="סינון לפי מחיר"
          value={tier ?? "all"}
          options={[
            { key: "all", name: "חינם ו-Pro", href: href({ tier: undefined }) },
            { key: "free", name: "חינם", href: href({ tier: "free" }) },
            { key: "pro", name: "Pro", href: href({ tier: "pro" }) },
          ]}
        />
        <FilterSelect label="סידור" value={sort ?? "category"} options={SORTS.map((o) => ({ key: o.key ?? "category", name: o.name, href: href({ sort: o.key }) }))} />
        {admin && (
          <div className="ms-auto">
            <ManageLink href="/admin/categories">ניהול קטגוריות ודף הבית</ManageLink>
          </div>
        )}
      </div>
      {groups.length === 0 && categories.find((g) => g.id === category)?.items.length === 0 ? (
        <p className="mt-8">עוד אין מסלולים בקטגוריה הזאת. משייכים אליה מסלול דרך &quot;ניהול קטגוריות ודף הבית&quot;.</p>
      ) : groups.length === 0 && (
        <p className="mt-8">
          אין מסלולים שמתאימים לכל הסינונים יחד. <Link href="/tracks" className="font-bold text-brand-700 underline dark:text-brand-300">לכל מסלולי הלימוד</Link>
        </p>
      )}
      <div className="mt-6 space-y-10">
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className="mb-4 text-2xl font-black">
              {!sort && fields?.[g.id] ? <PencilText field={fields[g.id]!}>{g.name}</PencilText> : g.name}
            </h2>
            <ul className={trackGrid}>
              {g.items.map((t) => (
                <li key={t.slug} className="grid">
                  <TrackCard track={t} />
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
