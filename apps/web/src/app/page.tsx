import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Users } from "lucide-react";
import { homeItems } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { formatDate } from "@/lib/labels";
import { getCourses, getTracks, listArticles, siteImage } from "@/lib/edits/catalog";
import { seesHidden, visibleTo } from "@/lib/visibility";
import { Night } from "@/components/Night";
import { Byline } from "@/components/profile/Byline";
import { CardLink, EditText, SiteText } from "@/components/manage/EditText";
import { ImageTools } from "@/components/manage/ImageTools";
import { ItemTools } from "@/components/manage/ItemTools";
import { HiddenBadge } from "@/components/HiddenBadge";
import { LabShowcase } from "@/components/home/LabShowcase";
import { TrackGrid } from "@/components/home/TrackGrid";
import { showcaseSamples } from "@/lib/licenseExam";
import { Journey } from "@/components/world/Journey";
import { JOURNEY, journeyLinks, type StopLink } from "@/lib/journey";
import { SITE_IMAGES } from "@/lib/siteTexts";
import { CourseCard } from "@/components/courses/CourseCard";
import { listAllSimulators } from "@/lib/simulators";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [hero, manages, tracks, courses, allArticles, layout, sims] = await Promise.all([
    siteImage("home"), seesHidden(),
    getTracks().then(visibleTo), getCourses().then(visibleTo), listArticles().then(visibleTo), getLayout("tracks"),
    // the page must not go down with the database
    listAllSimulators().catch(() => []),
  ]);
  const links = await journeyLinks(tracks, await visibleTo(sims));
  const articles = allArticles.slice(0, 2);
  return (
    <div className="space-y-16 lg:space-y-20">
      <Night />
      <Journey
        plain={manages}
        picture={hero === SITE_IMAGES.home.src ? undefined : hero}
        tools={<ImageTools kind="banner" id="home" shown={Boolean(hero)} className="absolute end-4 top-20 z-30" />}
        stops={JOURNEY.map((stop, i) => ({
          key: stop.key,
          volts: stop.volts,
          name: stop.name,
          panel: stop.key === "hero" ? <Opening /> : <StopPanel stop={stop.key} links={links[i]!} />,
        }))}
      />

      <section id="tracks" className="scroll-mt-20">
        <TrackGrid tracks={homeItems(layout, tracks)} title={<SiteText k="home.tracks-title" />} intro={<SiteText k="home.tracks-intro" />} />
      </section>

      {courses.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-black sm:text-3xl">
            <SiteText k="home.courses-title" />
          </h2>
          {courses.map((c) => (
            <CourseCard key={c.slug} course={c} />
          ))}
        </section>
      )}

      <LabShowcase licensing={showcaseSamples()} tiers={Object.fromEntries(sims.map((s) => [s.slug, s.tier]))} />

      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                מגזין מקצועי
              </span>
              <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                <SiteText k="home.articles-title" />
              </h2>
            </div>
            <Link href="/articles" className="flex items-center gap-1 text-sm font-extrabold text-slate-700 hover:text-amber-700 dark:text-slate-300 dark:hover:text-spark-300">
              לכל המאמרים
              <ChevronLeft className="size-4" aria-hidden />
            </Link>
          </div>
          {articles.map((a) => (
            <div key={a.slug} className="relative">
            <CardLink
              href={`/articles/${a.slug}`}
              label={a.title}
              className="group block overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-spark-400"
            >
              {a.image && (
                <div className="relative -mx-6 -mt-6 mb-5 aspect-[3/2] bg-[#0d1a4a]">
                  <Image src={a.image} alt="" fill sizes="(min-width: 1024px) 660px, 100vw" className="object-cover" />
                </div>
              )}
              <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <time dateTime={a.date}>{formatDate(a.date)}</time>
                <span aria-hidden>·</span>
                <span><Byline article={a} /></span>
                <HiddenBadge item={a} />
              </p>
              <h3 className="text-xl font-black transition-colors group-hover:text-amber-700 dark:group-hover:text-spark-300"><EditText kind="article" id={a.slug} field="title">{a.title}</EditText></h3>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600 has-[[data-pencil]]:line-clamp-none has-[[data-inline-text]]:line-clamp-none dark:text-slate-400"><EditText kind="article" id={a.slug} field="summary">{a.summary}</EditText></p>
              <p className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3 text-xs font-extrabold text-amber-700 dark:border-slate-800 dark:text-spark-300">
                לקריאת המאמר
                <ChevronLeft className="size-4" aria-hidden />
              </p>
            </CardLink>
            <ItemTools kind="article" id={a.slug} title={a.title} onImage={Boolean(a.image)} className="absolute end-3 top-3 z-10" />
            </div>
          ))}
          {articles.length === 0 && <p className="text-slate-500 dark:text-slate-400">מאמרים חדשים בדרך.</p>}
        </div>

        <CardLink href="/community" label="קהילה" className="group relative isolate flex min-h-96 flex-col justify-end overflow-hidden rounded-2xl bg-[#0d1a4a] p-6 text-white lg:col-span-5">
          <Image
            src="/images/community.webp"
            alt=""
            fill
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="-z-20 object-cover object-top transition duration-500 group-hover:scale-105"
          />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d1a4a] via-[#0d1a4a]/85 to-transparent" />
          <span className="mb-3 flex items-center gap-2.5">
            <span className="rounded-xl bg-slate-900 p-2 text-amber-400">
              <Users className="size-5" aria-hidden />
            </span>
            <span className="text-sm font-bold text-brand-100">קהילת לומדים ואנשי מקצוע</span>
          </span>
          <h2 className="text-2xl font-black">
            <SiteText k="home.community-title" />
          </h2>
          <p className="mt-2 text-brand-100"><SiteText k="home.community-text" /></p>
          <span className="mt-5 block rounded-xl bg-spark-400 py-3 text-center text-sm font-extrabold text-slate-950 transition-colors group-hover:bg-spark-300">
            הצטרפות לקהילה (ללא עלות)
          </span>
        </CardLink>
      </section>
    </div>
  );
}

function Opening() {
  return (
    <>
      <p className="mb-3 font-semibold text-spark-300">
        <SiteText k="home.badge" />
      </p>
      <h1 className="text-[2.75rem] leading-[1.06] font-black tracking-tight drop-shadow-lg lg:text-7xl">
        <SiteText k="home.title-start" />{" "}
        <span className="inline-block">
          <span className="underline [text-decoration-skip-ink:none] decoration-spark-400 decoration-4 underline-offset-8 lg:decoration-6 lg:underline-offset-12">
            <SiteText k="home.title-mark" />
          </span>{" "}
          <SiteText k="home.title-end" />
        </span>
      </h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-brand-100 md:text-lg lg:mt-6">
        <SiteText k="home.intro" />
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3 md:mt-7">
        <CardLink href="/tracks/basics" label="מסלול היסודות" className="flex min-h-13 items-center gap-2 rounded-2xl bg-spark-400 px-5 text-base md:px-6 font-black text-slate-950 transition-colors hover:bg-spark-300">
          <SiteText k="home.start" />
          <ChevronLeft className="size-5" aria-hidden />
        </CardLink>
        <Link href="#tracks" className="flex min-h-13 items-center rounded-2xl border-2 border-white/35 bg-white/10 px-4 md:px-5 text-base font-bold transition-colors hover:bg-white/20">
          למסלולי הלימוד
        </Link>
      </div>
    </>
  );
}

function StopPanel({ stop, links }: { stop: Exclude<(typeof JOURNEY)[number]["key"], "hero">; links: StopLink[] }) {
  return (
    <>
      <h2 className="text-4xl leading-[1.1] font-black text-balance lg:text-5xl">
        <SiteText k={`home.stop-${stop}-title`} />
      </h2>
      <p className="mt-2 text-base leading-relaxed text-brand-100 md:mt-4 md:text-lg">
        <SiteText k={`home.stop-${stop}-text`} />
      </p>
      {links.length > 0 && (
        <ul className="mt-3 divide-y divide-[#33508f] border-y border-[#33508f] md:mt-6">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="group flex min-h-14 items-center justify-between gap-4 py-2 md:py-3">
                <span>
                  <span className="block text-base leading-snug font-extrabold group-hover:text-spark-300 md:text-lg">{l.title}</span>
                  {l.hidden && <HiddenBadge item={{ public: false }} />}
                  <span className="block text-sm text-[#bcd0ee]">{l.note}</span>
                </span>
                {l.tag && <span className={`text-sm font-semibold ${l.tag === "Pro" ? "text-spark-300" : "text-emerald-300"}`}>{l.tag}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
