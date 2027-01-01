import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { can } from "@electricademy/auth";
import { getLessonMinutes, hasLesson, isLessonPublic, lessonPath, requiredFeature, type Module, type Track } from "@electricademy/content";
import { getDb, lessonProgress } from "@electricademy/db";
import { Badge, buttonClass, Card, cn } from "@electricademy/ui";
import { LiveRail } from "@/components/world/LiveRail";
import { Night } from "@/components/Night";
import { PageBanner } from "@/components/PageBanner";
import { LawCallout } from "@/components/law/LawCallout";
import { HiddenBadge } from "@/components/HiddenBadge";
import { CardLink, EditText } from "@/components/manage/EditText";
import { VideoMark } from "@/components/tracks/VideoMark";
import { TrackLevel } from "@/components/manage/TrackLevel";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { groupByCategory } from "@/lib/categories";
import { getLayout } from "@/lib/categoryStore";
import { firstCard, TrackCard, trackGrid } from "@/components/tracks/TrackCard";
import { getTrack, getTracks, hasOwnTier } from "@/lib/edits/catalog";
import { canView, seesHidden, visibleTo } from "@/lib/visibility";
import { findCourse } from "@/lib/courses/access";
import { loadProgress } from "@/lib/courses/progressStore";
import { doneLessons, dueCards, lastPlace, placeHref, toolTitle, TOOLS_MODULE } from "@/lib/courses/trackPlaces";
import { lessonCountText } from "@/lib/lessonCount";
import { getUnitVideos } from "@/lib/videos";

// Per-user progress is read on every request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ track: string }> }): Promise<Metadata> {
  const track = await getTrack((await params).track);
  if (!track || !(await canView(track))) return {};
  return { title: track.title, description: track.description };
}

/** The parts of the project course, each at the unit that opens it. */
const COURSE_PARTS: Record<string, string> = {
  opening: "מה המתקן צריך",
  "single-line": "הרשת, הקצר והכבלים",
  earthing: "הגנה, איכות ובקרה",
  finish: "סיום",
  "ext-generator": "הרחבות, רשות",
};

type LessonState = "done" | "next" | "open" | "soon";

interface LessonView {
  slug: string;
  title: string;
  /** What the lesson covers; shown while it is "coming soon". */
  summary?: string;
  /** Heading of the chapter this lesson opens. */
  chapter?: string;
  href: string;
  number: string;
  minutes: number | null;
  state: LessonState;
  /** Written, but held back from visitors: only admins get here with it. */
  heldBack: boolean;
}

interface ModuleView {
  slug: string;
  title: string;
  description: string;
  lessons: LessonView[];
  done: number;
  minutes: number;
  /** "3" for the third module, or the module's own label ("0", "א"). */
  label: string;
  /** The user may not open this module's lessons. */
  locked: boolean;
  /** Open to every signed-in user inside a paid track. */
  preview: boolean;
  /** The whole unit is held back from visitors. */
  heldBack: boolean;
  objectives?: string[];
  part?: string;
}

/** Joins the catalog with what's written on disk and what this user has finished. */
function buildView(track: Track, done: Set<string>, canOpen: (m: Module) => boolean, admin: boolean, stoppedAt?: string) {
  let next: LessonView | undefined;
  let nextLocked = false;
  // in a course the learner goes on from where they stopped, not from the first lesson they skipped
  const all = track.modules.flatMap((m) => m.lessons.map((l) => lessonPath(track.slug, m.slug, l.slug)));
  const resume = stoppedAt ? all.slice(Math.max(0, all.indexOf(stoppedAt))).find((p) => !done.has(p)) : undefined;
  const modules: ModuleView[] = track.modules.map((m, mi) => {
    const lessons = m.lessons.map((l, li): LessonView => {
      const path = lessonPath(track.slug, m.slug, l.slug);
      const open = isLessonPublic(track, m, l);
      const ready = (open || admin) && hasLesson(track.slug, m.slug, l.slug);
      const view: LessonView = {
        slug: l.slug,
        title: l.title,
        summary: l.summary,
        chapter: l.chapter,
        href: `/tracks/${path}`,
        number: `${m.label ?? mi + 1}.${li + 1}`,
        minutes: ready ? getLessonMinutes(track.slug, m.slug, l.slug) : null,
        state: done.has(path) ? "done" : ready ? "open" : "soon",
        // on a hidden track the mark at the top of the page says it for all of its lessons
        heldBack: ready && !open && track.public === true,
      };
      if (view.state === "open" && !next && (!resume || path === resume)) {
        view.state = "next";
        next = view;
        nextLocked = !canOpen(m);
      }
      return view;
    });
    return {
      slug: m.slug,
      title: m.title,
      description: m.description,
      lessons,
      done: lessons.filter((l) => l.state === "done").length,
      minutes: lessons.reduce((sum, l) => sum + (l.minutes ?? 0), 0),
      label: m.label ?? String(mi + 1),
      locked: !canOpen(m),
      preview: Boolean(m.preview),
      heldBack: admin && m.public === false,
      objectives: m.objectives,
      part: m.part ?? (track.feature === "final_project" ? COURSE_PARTS[m.slug] : undefined),
    };
  });
  // The extensions of the project course are the learner's choice, so they do not hold back the progress.
  const counted = modules.filter((m) => !m.slug.startsWith("ext-"));
  // out of what is written, as in the personal area
  const total = counted.reduce((n, m) => n + m.lessons.filter((l) => l.state !== "soon").length, 0);
  const completed = counted.reduce((n, m) => n + m.done, 0);
  return {
    modules,
    next,
    nextLocked,
    total,
    completed,
    minutes: modules.reduce((n, m) => n + m.minutes, 0),
    ready: modules.reduce((n, m) => n + m.lessons.filter((l) => l.minutes !== null).length, 0),
    pct: total ? Math.round((completed / total) * 100) : 0,
  };
}

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  const track = await getTrack((await params).track);
  if (!track || !(await canView(track))) notFound();

  const [user, access, admin] = await Promise.all([getSessionUser(), getCurrentAccess(), seesHidden()]);
  const done = new Set<string>();
  // A track made of a course app shows the course's own progress; both are one.
  const app = track.course ? await findCourse(track.course) : null;
  const state = app && user && can(access, requiredFeature(track)) ? await loadProgress(user.id, app.slug) : null;
  const last = lastPlace(state);
  if (app) for (const l of doneLessons(state, track.modules, app.finalPass)) done.add(`${track.slug}/${l}`);
  else if (user) {
    const rows = await getDb()
      .select({ path: lessonProgress.lessonPath })
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, user.id));
    for (const r of rows) if (r.path.startsWith(`${track.slug}/`)) done.add(r.path);
  }
  const view = buildView(track, done, (m) => can(access, requiredFeature(track, m)), admin, last ? `${track.slug}/${last.module}/${last.lesson}` : undefined);
  // The call to action is locked when the lesson it would open is; with nothing to open, by the track's own rule.
  const videos = new Map(await Promise.all(track.modules.map(async (m) => [m.slug, await getUnitVideos(track, m)] as const)));
  const locked = view.next ? view.nextLocked : !can(access, requiredFeature(track));
  const course = track.feature === "final_project";
  const due = dueCards(state);
  // The module holding the next lesson opens by default; otherwise the first one.
  const openModule = view.modules.find((m) => m.lessons.some((l) => l.state === "next"))?.slug ?? view.modules[0]?.slug;

  const lessonCount = view.modules.reduce((n, m) => n + m.lessons.length, 0);
  const started = view.completed > 0 || Boolean(last);
  const facts = [
    { label: app ? "פרקים" : course ? "יחידות" : "מודולים", value: app ? app.chapters.length : view.modules.length },
    { label: "שיעורים", value: lessonCount },
    ...(view.ready < lessonCount ? [{ label: "מוכנים ללימוד", value: view.ready }] : []),
    ...(view.minutes > 0 ? [{ label: "זמן לימוד", value: formatDuration(view.minutes) }] : []),
  ];
  const others = await relatedTracks(track);

  return (
    <div className="space-y-6">
      <Night />
      <PageBanner
        tall
        title={<EditText kind="track" id={track.slug} field="title">{track.title}</EditText>}
        subtitle={<EditText kind="track" id={track.slug} field="description">{track.description}</EditText>}
        image={track.image}
        imageOf={{ kind: "track", id: track.slug }}
        crumbs={
          <nav aria-label="פירורי לחם" className="text-sm text-brand-100">
            <Link href="/tracks" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white">
              כל מסלולי הלימוד
            </Link>
          </nav>
        }
        eyebrow={
          <span className="flex flex-wrap items-center gap-2 text-brand-100">
            <Tags kind="track" id={track.slug} title={track.title} tier={track.tier} ownTier={hasOwnTier(track)} price={course ? "קורס בתשלום" : undefined} />
            <TrackLevel slug={track.slug} title={track.title} />
            {[...videos.values()].some(Boolean) && <VideoMark />}
            <HiddenBadge item={track} />
            <ItemTools kind="track" id={track.slug} title={track.title} label="הגדרות המסלול" />
          </span>
        }
        strip={
          <dl className="site-width mx-auto grid grid-cols-2 gap-x-10 gap-y-3 px-4 py-4 sm:flex sm:flex-wrap md:gap-x-14">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col-reverse">
                <dt className="text-sm text-brand-100">{f.label}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{f.value}</dd>
              </div>
            ))}
          </dl>
        }
      >
        <p className="text-brand-100">
          למי זה מתאים: <EditText kind="track" id={track.slug} field="audience">{track.audience}</EditText>
        </p>
        <div className="mt-3 sm:max-w-sm">
          <ContinueCta track={track} next={view.next} started={started} locked={locked} loggedIn={Boolean(user)} />
        </div>
      </PageBanner>

      {(track.slug === "licensing" || track.slug === "professionals") && <LawCallout />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <section aria-labelledby="modules-heading">
          <h2 id="modules-heading" className="mb-6 pe-14 text-3xl font-black">
            {app ? "הפרקים" : course ? "מה לומדים, יחידה אחר יחידה" : "מה לומדים, תחנה אחר תחנה"}
          </h2>
          {/* The line is lit as far as the learner got. */}
          <LiveRail button="-top-15">
          {view.modules.map((m) => (
            <Fragment key={m.slug}>
              {m.part && (
                <h3 className="pt-6 pb-1 text-base font-bold text-brand-700 dark:text-brand-300">{m.part}</h3>
              )}
              <ModuleCard track={track.slug} module={m} unit={course} chapterOf={app ? track.slug : undefined} defaultOpen={m.slug === openModule} video={videoOf(videos.get(m.slug))} />
            </Fragment>
          ))}
          </LiveRail>
        </section>

        <aside className={cn("space-y-4 lg:sticky lg:top-24", !user && "max-lg:hidden")} aria-label="ההתקדמות שלי">
          <Card className="space-y-5">
            <div className="flex items-center gap-4">
              <ProgressRing pct={view.pct} />
              <div className="min-w-0">
                <p className="font-bold">ההתקדמות שלך</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {user ? `${view.completed} מתוך ${view.total} שיעורים` : "התחברו כדי לשמור התקדמות"}
                </p>
              </div>
            </div>
            <div className="max-lg:hidden">
              <ContinueCta track={track} next={view.next} started={started} locked={locked} loggedIn={Boolean(user)} />
            </div>
          </Card>

          {app && !locked && (
            <Card className="space-y-1">
              <p className="font-bold">כלי המסלול</p>
              <ul>
                {["review", "diagnostic", "glossary", "case", "search", "record", "about"]
                  // the diagnostic quiz is for those who have not started
                  .filter((t) => t !== "diagnostic" || !last)
                  .map((t) => (
                    <li key={t}>
                      <Link
                        href={placeHref(track.slug, { module: TOOLS_MODULE, lesson: t })}
                        prefetch={false}
                        className="flex min-h-11 items-center justify-between gap-2 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
                      >
                        {toolTitle(app.slug, track.modules, t)}
                        {t === "review" && due > 0 && <Badge tone="brand">{due === 1 ? "כרטיסייה אחת" : `${due} כרטיסיות`}</Badge>}
                      </Link>
                    </li>
                  ))}
              </ul>
            </Card>
          )}

          {course && (
            <Card className="space-y-2">
              <p className="font-bold">תיק הפרויקט שלי</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                הנתונים והתוצאות של הפרויקט שלך במקום אחד. כל יחידה קוראת ממנו וכותבת אליו.
              </p>
              <Link href="/my-project" className={buttonClass("secondary", "w-full")}>
                פתיחת התיק
              </Link>
            </Card>
          )}

        </aside>
      </div>

      {others.length > 0 && (
        <section aria-labelledby="others-heading" className="pt-10">
          <h2 id="others-heading" className="mb-6 text-3xl font-black">עוד מסלולי לימוד</h2>
          <div className={trackGrid}>
            {others.map((t, i) => (
              <div key={t.slug} className={cn("grid", i === 0 && others.length === 3 && firstCard(3))}>
                <TrackCard track={t} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Three other tracks, those of the same category first. */
async function relatedTracks(track: Track): Promise<Track[]> {
  const groups = groupByCategory("tracks", await getLayout("tracks"), await visibleTo(await getTracks()));
  const mine = groups.find((g) => g.items.some((t) => t.slug === track.slug));
  return [...(mine?.items ?? []), ...groups.filter((g) => g !== mine).flatMap((g) => g.items)].filter((t) => t.slug !== track.slug).slice(0, 3);
}

function ContinueCta({
  track,
  next,
  started,
  locked,
  loggedIn,
}: {
  track: Track;
  next: LessonView | undefined;
  started: boolean;
  locked: boolean;
  loggedIn: boolean;
}) {
  // Nothing is written yet, so there is nothing to sell or to sign in for.
  if (!next && !started) {
    return <p className="font-semibold text-slate-700 dark:text-slate-200">השיעורים בהכנה. בינתיים אפשר לראות כאן מה יהיה במסלול.</p>;
  }
  if (locked) {
    if (track.feature === "final_project" && !loggedIn) {
      return (
        <Link href={`/login?callbackUrl=/tracks/${track.slug}`} className={buttonClass("primary", "w-full")}>
          התחברות, ויחידה 1 נפתחת
        </Link>
      );
    }
    return (
      <Link href="/pricing" className={buttonClass("primary", "w-full")}>
        {track.feature === "final_project" ? "🔒 פתיחת הקורס עם Pro" : "🔒 פתיחת המסלול עם Pro"}
      </Link>
    );
  }
  if (!next) {
    return (
      <p className="rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
        סיימתם את כל השיעורים הזמינים 🎉
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <Link
        href={next.href}
        className={buttonClass("spark", "min-h-13 w-full text-base! shadow-[0_0_24px_-6px] shadow-spark-400")}
      >
        <span className="truncate">{started ? "להמשיך" : "להתחיל"}: {next.title}</span> <span aria-hidden>←</span>
      </Link>
      {!loggedIn && (
        <Link
          href={`/login?callbackUrl=/tracks/${track.slug}`}
          className="flex min-h-11 items-center justify-center text-sm font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300"
        >
          התחברות, כדי לשמור התקדמות
        </Link>
      )}
    </div>
  );
}

function ModuleCard({
  track,
  module: m,
  unit,
  chapterOf,
  defaultOpen,
  video,
}: {
  track: string;
  module: ModuleView;
  /** A course unit ("יחידה 7") rather than a module of a track. */
  unit: boolean;
  /** Slug of the track made of a course app that this is a chapter of. */
  chapterOf?: string;
  defaultOpen: boolean;
  /** Its lessons can be watched. */
  video: { lessons: number; minutes: number } | null;
}) {
  const locked = m.locked;
  const complete = m.lessons.length > 0 && m.done === m.lessons.length;
  const inProgress = !complete && m.done > 0;
  const isChapter = Boolean(chapterOf) && m.lessons.length > 1;
  const ready = m.lessons.filter((l) => l.state !== "soon").length;
  return (
    <details
      id={`module-${m.slug}`}
      open={defaultOpen}
      className="group/module scroll-mt-20 border-b border-slate-200 dark:border-slate-800"
    >
      <summary
        data-node={m.done > 0 ? "" : ready > 0 ? "ready" : "off"}
        className={cn("flex cursor-pointer list-none gap-4 rounded-lg py-5 hover:text-brand-700 dark:hover:text-brand-300 [&::-webkit-details-marker]:hidden", video ? "items-start" : "items-center")}
      >
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-extrabold">
            {!(chapterOf && !isChapter) && <span className="block text-sm font-semibold text-slate-600 dark:text-slate-400">{unit ? "יחידה" : isChapter ? "פרק" : "מודול"} {m.label}</span>}
            <EditText kind="module" id={`${track}/${m.slug}`} field="title">{m.title}</EditText> {m.heldBack && <HiddenBadge item={{ public: false }} />}
          </h3>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {lessonCountText(m.lessons.length, ready)}{m.minutes > 0 && ` · ${formatDuration(m.minutes)}`}
          </p>
          {video && (
            <Link
              href={`/tracks/${track}/${m.slug}/video`}
              prefetch={false}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-700 px-4 text-sm font-bold text-white transition hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
            >
              <PlayIcon className="size-3.5" />
              <span>
                צפייה בווידאו<span className="sr-only"> של {m.title}</span>
              </span>
              <span className="font-normal">
                {video.lessons === 1 ? "שיעור אחד" : `${video.lessons} שיעורים`}, {video.minutes} דק׳
              </span>
            </Link>
          )}
        </div>
        {complete ? (
          <Badge tone="success">הושלם</Badge>
        ) : inProgress ? (
          <Badge tone="brand">
            בלמידה · {m.done}/{m.lessons.length}
          </Badge>
        ) : unit && m.preview ? (
          <Badge tone="success">פתוח לנרשמים</Badge>
        ) : null}
        <ChevronIcon className="size-5 shrink-0 text-slate-400 transition group-open/module:rotate-180" />
      </summary>

      <div className="pb-6">
        <ItemTools kind="module" id={`${track}/${m.slug}`} title={m.title} label={unit ? "הגדרות היחידה" : "הגדרות המודול"} className="mb-3" />
        <p className="mb-4 max-w-2xl text-slate-600 dark:text-slate-400">
          {unit && <span className="font-semibold text-slate-700 dark:text-slate-300">התוצר לספר הפרויקט: </span>}
          <EditText kind="module" id={`${track}/${m.slug}`} field="description">{m.description}</EditText>
        </p>
        {m.objectives && (
          <div className="mb-4 text-sm">
            <p className="font-semibold text-slate-700 dark:text-slate-300">בסוף הפרק אפשר יהיה:</p>
            <ul className="list-disc ps-5 text-slate-600 dark:text-slate-400">
              {m.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>
        )}
        {runsOf(m.lessons).map((run) => {
          const rows = (
            <ol key={run[0]!.slug}>
              {run.map((l) => (
                <Fragment key={l.slug}>
                  {l.chapter && (
                    <li className="pt-5 pb-1">
                      <h4 className="text-sm font-bold text-brand-700 dark:text-brand-300">{l.chapter}</h4>
                    </li>
                  )}
                  <LessonRow lesson={l} locked={locked} tools={<ItemTools kind="lesson" id={l.href.slice("/tracks/".length)} title={l.title} />} />
                </Fragment>
              ))}
            </ol>
          );
          // a long run of lessons that can't be entered yet does not stand between those that can
          return ready > 0 && run[0]!.state === "soon" && run.length > 2 ? (
            <details key={run[0]!.slug} className="group/run">
              <summary data-node="off" data-small="" className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-slate-600 hover:text-brand-700 dark:text-slate-400 dark:hover:text-brand-300 [&::-webkit-details-marker]:hidden">
                עוד {run.length} שיעורים בהכנה
                <ChevronIcon className="size-4 transition group-open/run:rotate-180" />
              </summary>
              {rows}
            </details>
          ) : (
            rows
          );
        })}
        {isChapter && !locked && (
          <p className="mt-3 flex flex-wrap gap-x-5 text-sm">
            {[
              [`cards-${m.label}`, "כרטיסיות הפרק"],
              [`chapter-${m.label}`, "מקורות הפרק"],
            ].map(([lesson, text]) => (
              <Link
                key={lesson}
                prefetch={false}
                href={placeHref(chapterOf!, { module: TOOLS_MODULE, lesson: lesson! })}
                className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline dark:text-brand-300"
              >
                {text}
              </Link>
            ))}
          </p>
        )}
      </div>
    </details>
  );
}

/** The lessons, divided where the written ones and the coming ones meet. */
function runsOf(lessons: LessonView[]): LessonView[][] {
  const runs: LessonView[][] = [];
  for (const l of lessons) {
    const run = runs.at(-1);
    if (run && (run[0]!.state === "soon") === (l.state === "soon")) run.push(l);
    else runs.push([l]);
  }
  return runs;
}

const NODE_OF: Record<LessonState, string> = { done: "", next: "here", open: "ready", soon: "off" };

/** A stop on the track's line. */
function LessonRow({ lesson: l, locked, tools }: { lesson: LessonView; locked: boolean; tools: ReactNode }) {
  const id = l.href.slice("/tracks/".length);
  const isNext = l.state === "next" && !locked;
  const body = (
    <>
      <span className="w-9 shrink-0 text-sm text-slate-500 tabular-nums dark:text-slate-400">{l.number}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("font-semibold", l.state === "soon" && "font-normal text-slate-600 dark:text-slate-400")}>
          <EditText kind="lesson" id={id} field="title">{l.title}</EditText>
        </span>
        {l.heldBack && (
          <span className="ms-2 inline-block">
            <HiddenBadge item={{ public: false }} />
          </span>
        )}
        {isNext && <span className="ms-2 inline-block rounded-full bg-spark-400 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-slate-950">הבא בתור</span>}
        {l.state === "soon" && l.summary && (
          <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400"><EditText kind="lesson" id={id} field="summary">{l.summary}</EditText></span>
        )}
      </span>
      {l.state !== "soon" && (
        <span className="flex shrink-0 items-center gap-1.5 text-sm text-slate-600 tabular-nums dark:text-slate-300">
          {l.state === "done" && (
            <>
              <CheckIcon className="size-4 text-brand-600 dark:text-brand-300" />
              <span className="sr-only">הושלם</span>
            </>
          )}
          {locked && l.state !== "done" && (
            <>
              <LockKeyhole className="size-4" aria-hidden />
              <span className="sr-only">נעול</span>
            </>
          )}
          {l.minutes !== null && `${l.minutes} דק׳`}
        </span>
      )}
    </>
  );
  const row = "flex min-h-13 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 -mx-3";
  return (
    <li data-node={NODE_OF[l.state]} data-small="" className="flex items-center gap-3">
      {l.state === "soon" ? (
        <div className={row}>{body}</div>
      ) : (
        <CardLink href={l.href} label={l.title} className={cn(row, "transition-colors", isNext ? "bg-white ring-1 ring-spark-400 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800" : "hover:bg-slate-200/60 dark:hover:bg-slate-800")}>
          {body}
        </CardLink>
      )}
      {tools}
    </li>
  );
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-16 shrink-0" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="אחוז השלמה">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-slate-100 dark:stroke-slate-800" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cn("transition-[stroke-dashoffset] duration-700", pct === 100 ? "stroke-emerald-500" : "stroke-spark-400")}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-extrabold tabular-nums">{pct}%</span>
    </div>
  );
}

const videoOf = (unit: Awaited<ReturnType<typeof getUnitVideos>> | undefined) => (unit ? { lessons: unit.videos.length, minutes: Math.max(1, Math.round(unit.duration / 60)) } : null);

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} דק׳`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} ש׳ ${m} דק׳` : `${h} ש׳`;
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden>
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
    </svg>
  );
}

/** Media controls aren't mirrored in RTL. */
function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <path d="M4 2.5v11a.5.5 0 00.77.42l8.5-5.5a.5.5 0 000-.84l-8.5-5.5A.5.5 0 004 2.5z" />
    </svg>
  );
}
