import Link from "next/link";
import type { Metadata } from "next";
import { Search as SearchIcon } from "lucide-react";
import { LiveRail } from "@/components/world/LiveRail";
import { Night } from "@/components/Night";
import { PageBanner } from "@/components/PageBanner";
import { countReadyLessons, type Track } from "@electricademy/content";
import { CourseCard } from "@/components/courses/CourseCard";
import { FilterSelect } from "@/components/categories/FilterSelect";
import { groupByCategory, OTHER_ID } from "@/lib/categories";
import { categoryFields, getLayout } from "@/lib/categoryStore";
import { getLevels } from "@/lib/levelStore";
import { firstCard, TrackCard, trackGrid } from "@/components/tracks/TrackCard";
import { ListMenu } from "@/components/manage/ListMenu";
import { PencilText } from "@/components/manage/PencilText";
import { field, quietButton } from "@/components/community/styles";
import { cn } from "@electricademy/ui";
import { getCourses, getTracks, siteBanner } from "@/lib/edits/catalog";
import { SiteText } from "@/components/manage/EditText";
import { ManageLink } from "@/components/manage/ManageLink";
import { byDay } from "@/lib/trackOrder";
import { searchTrack } from "@/lib/trackSearch";
import { hasVideos } from "@/lib/videos";
import { seesHidden, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מסלולי לימוד" };

type Search = { q?: string; category?: string; tier?: string; level?: string; media?: string; sort?: string };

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
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 80) : "";
  const found = new Map(visible.flatMap((t) => { const hit = searchTrack(t, q); return hit ? [[t.slug, hit] as const] : []; }));
  const media = search.media === "video" ? search.media : undefined;
  const withVideo = new Set((await Promise.all(visible.map(async (t) => ((await hasVideos(t)) ? t.slug : null)))).filter((s) => s !== null));
  const sort = SORTS.find((o) => o.key === search.sort)?.key;
  // the owner sees a category that is still empty; it is there to be filled
  const categories = groupByCategory("tracks", layout, visible).filter((g) => admin || g.items.length > 0);
  const category = categories.find((g) => g.id === search.category)?.id;
  const href = (change: Search) => {
    const query = new URLSearchParams(Object.entries({ q, category, tier, level, media, sort, ...change }).filter((e): e is [string, string] => Boolean(e[1]))).toString();
    return query ? `/tracks?${query}` : "/tracks";
  };

  // each row of filters counts what the other rows leave
  const fits = (t: Track) => found.has(t.slug) && (!tier || t.tier === tier) && (!media || withVideo.has(t.slug));
  const byCategory = categories.map((g) => ({ ...g, items: g.items.filter((t) => fits(t) && (!level || of.get(t.slug) === level)) }));
  const inCategory = categories.filter((g) => !category || g.id === category).flatMap((g) => g.items).filter(fits);
  const byLevel = levels.map((l) => ({ ...l, total: l.count, count: inCategory.filter((t) => of.get(t.slug) === l.id).length }));

  // the whole courses are not tracks: they show with no filter, and a search goes through them too
  const wholeCourses = category || tier || level || media || sort ? [] : courses.filter((c) => searchTrack({ ...c, audience: "", modules: [] }, q));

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
  // a few tracks in many categories would leave a row with one card each: then they stand together, those to start with first
  const flat = !sort && !admin && groups.filter((g) => g.items.length >= 3).length * 2 < groups.length;
  const together = flat ? groups.flatMap((g) => g.items.map((track) => ({ track, category: g.name }))).sort((a, b) => Number(countReadyLessons(b.track) > 0) - Number(countReadyLessons(a.track) > 0)) : [];
  const categoryItems = byCategory.map((g, i) => ({ id: g.id, name: g.name, count: g.items.length, total: categories[i]!.items.length, href: href({ category: g.id }), fixed: g.id === OTHER_ID }));
  const categoryFilter = { label: "סינון לפי קטגוריה", value: category ?? null, all: { name: `כל הקטגוריות (${byCategory.reduce((n, g) => n + g.items.length, 0)})`, href: href({ category: undefined }) } };
  const levelItems = byLevel.map((l) => ({ id: l.id, name: l.name, count: l.count, total: l.total, href: href({ level: l.id }) }));
  const levelFilter = { label: "סינון לפי רמת קושי", value: level ?? null, all: { name: `כל הרמות (${inCategory.length})`, href: href({ level: undefined }) } };
  const fields = admin ? await categoryFields("tracks") : null;
  return (
    <>
      <Night />
      <PageBanner title={<SiteText k="tracks.title" />} subtitle={<SiteText k="tracks.intro" />} {...(await siteBanner("tracks"))}>
        <form role="search" action="/tracks" className="relative mt-2">
          {Object.entries({ category, tier, level, media, sort }).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
          <input type="search" name="q" key={q} defaultValue={q} maxLength={80} enterKeyHint="search" aria-label="חיפוש במסלולי הלימוד" placeholder="חיפוש מסלול, יחידה או שיעור" className={cn(field, "h-13! w-full pe-12!")} />
          <button aria-label="חיפוש" className="absolute end-0 top-0 grid size-13 place-items-center rounded-xl text-slate-700 dark:text-slate-200">
            <SearchIcon className="size-5" aria-hidden />
          </button>
        </form>
      </PageBanner>
      <div className="flex items-center gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:pb-1 md:flex-wrap [&>*]:shrink-0">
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
        {(media || withVideo.size > 0) && (
          <FilterSelect
            label="סינון לפי מדיה"
            value={media ?? "all"}
            options={[
              { key: "all", name: "כל סוגי המדיה", href: href({ media: undefined }) },
              { key: "video", name: "קורסי וידאו", href: href({ media: "video" }) },
            ]}
          />
        )}
        <FilterSelect label="סידור" value={sort ?? "category"} options={SORTS.map((o) => ({ key: o.key ?? "category", name: o.name, href: href({ sort: o.key }) }))} />
        {admin && (
          <div className="ms-auto">
            <ManageLink href="/admin/categories">ניהול קטגוריות ודף הבית</ManageLink>
          </div>
        )}
      </div>
      {q && (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 text-sm">
          <span>
            תוצאות חיפוש: <b>{q}</b>
          </span>
          <Link href={href({ q: undefined })} className={quietButton}>
            ניקוי
          </Link>
        </p>
      )}
      {groups.length === 0 && !q && categories.find((g) => g.id === category)?.items.length === 0 ? (
        <p className="mt-8">עוד אין מסלולים בקטגוריה הזאת. משייכים אליה מסלול דרך &quot;ניהול קטגוריות ודף הבית&quot;.</p>
      ) : groups.length === 0 && wholeCourses.length === 0 && (
        <p className="mt-8">
          {q ? "לא נמצאו מסלולים שמתאימים לחיפוש ולסינונים." : "אין מסלולים שמתאימים לכל הסינונים יחד."} <Link href="/tracks" className="font-bold text-brand-700 underline dark:text-brand-300">לכל מסלולי הלימוד</Link>
        </p>
      )}
      {flat ? (
        <>
        <h2 className="sr-only">המסלולים</h2>
        <ul className={cn(trackGrid, "mt-6")}>
          {together.map(({ track, category }, i) => (
            <li key={track.slug} className={cn("grid", i === 0 && together.length > 2 && firstCard(together.length))}>
              <TrackCard track={track} found={found.get(track.slug)?.where} category={category} />
            </li>
          ))}
        </ul>
        </>
      ) : (
      <LiveRail className="mt-8 space-y-12">
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} data-node="" className="mb-5 text-3xl font-black">
              {!sort && fields?.[g.id] ? <PencilText field={fields[g.id]!}>{g.name}</PencilText> : g.name}
            </h2>
            <ul className={trackGrid}>
              {g.items.map((t) => (
                <li key={t.slug} className="grid">
                  <TrackCard track={t} found={found.get(t.slug)?.where} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </LiveRail>
      )}
      {wholeCourses.length > 0 && (
        <section className="mt-10 space-y-4">
          <div>
            <h2 className="text-2xl font-black">קורסים</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">קורסים שלמים ועצמאיים, מהפרק הראשון ועד מבחן גמר.</p>
          </div>
          {wholeCourses.map((c) => (
            <CourseCard key={c.slug} course={c} />
          ))}
        </section>
      )}
    </>
  );
}
