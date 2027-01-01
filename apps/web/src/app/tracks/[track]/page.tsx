import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { can } from "@electricademy/auth";
import { getLessonMinutes, hasLesson, isLessonPublic, lessonPath, requiredFeature, type Module, type Track } from "@electricademy/content";
import { getDb, lessonProgress } from "@electricademy/db";
import { Badge, buttonClass, Card, cn } from "@electricademy/ui";
import { LiveRail } from "@/components/world/LiveRail";
import { PageBanner } from "@/components/PageBanner";
import { LawCallout } from "@/components/law/LawCallout";
import { HiddenBadge } from "@/components/HiddenBadge";
import { CardLink, EditText } from "@/components/manage/EditText";
import { VideoMark } from "@/components/tracks/VideoMark";
import { TrackLevel } from "@/components/manage/TrackLevel";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { getTrack, hasOwnTier } from "@/lib/edits/catalog";
import { canView, seesHidden } from "@/lib/visibility";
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
  const total = counted.reduce((n, m) => n + m.lessons.length, 0);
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
  const reached = Math.max(...view.modules.map((m, i) => (m.done > 0 ? i : -1)));
  const openModule = view.modules.find((m) => m.lessons.some((l) => l.state === "next"))?.slug ?? view.modules[0]?.slug;

  return (
    <div className="space-y-6">
      <nav aria-label="פירורי לחם" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
        <Link href="/" className="hover:text-brand-700 dark:hover:text-brand-300">
          דף הבית
        </Link>
        <span aria-hidden>‹</span>
        <Link href="/tracks" className="hover:text-brand-700 dark:hover:text-brand-300">
          מסלולי לימוד
        </Link>
        <span aria-hidden>‹</span>
        <span aria-current="page" className="text-slate-700 dark:text-slate-300">
          {track.title}
        </span>
      </nav>

      <PageBanner
        title={<EditText kind="track" id={track.slug} field="title">{track.title}</EditText>}
        subtitle={<EditText kind="track" id={track.slug} field="description">{track.description}</EditText>}
        image={track.image}
        imageOf={{ kind: "track", id: track.slug }}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2 text-sm text-brand-200">
            <TrackLevel slug={track.slug} title={track.title} after=" ·" />
            <EditText kind="track" id={track.slug} field="audience">{track.audience}</EditText>
            <Tags kind="track" id={track.slug} title={track.title} tier={track.tier} ownTier={hasOwnTier(track)} price={course ? "קורס בתשלום" : undefined} />
            {[...videos.values()].some(Boolean) && <VideoMark />}
            <HiddenBadge item={track} />
            <ItemTools kind="track" id={track.slug} title={track.title} label="הגדרות המסלול" />
          </span>
        }
      >
        <ul className="mt-2 flex flex-wrap gap-2 text-sm text-brand-100">
          <MetaChip>
            {app ? app.chapters.length : view.modules.length} {app ? "פרקים" : course ? "יחידות" : "מודולים"}
          </MetaChip>
          <MetaChip>{lessonCountText(view.modules.reduce((n, m) => n + m.lessons.length, 0), view.ready)}</MetaChip>
          {view.minutes > 0 && <MetaChip>{formatDuration(view.minutes)}</MetaChip>}
        </ul>
      </PageBanner>

      {(track.slug === "licensing" || track.slug === "professionals") && <LawCallout />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-labelledby="modules-heading" className="space-y-3">
          <h2 id="modules-heading" className="text-xl font-bold">
            {app ? "הפרקים" : course ? "היחידות" : "מודולים ושיעורים"}
          </h2>
          {/* The line is lit as far as the learner got. */}
          <LiveRail className="space-y-3" button="-top-13">
          {view.modules.map((m, i) => (
            <Fragment key={m.slug}>
              {m.part && (
                <h3 className="pt-4 text-base font-bold text-slate-700 dark:text-slate-300">{m.part}</h3>
              )}
              <ModuleCard track={track.slug} module={m} unit={course} chapterOf={app ? track.slug : undefined} defaultOpen={m.slug === openModule} reached={i <= reached} video={videoOf(videos.get(m.slug))} />
            </Fragment>
          ))}
          </LiveRail>
        </section>

        <aside className="order-first space-y-4 lg:sticky lg:top-20 lg:order-none" aria-label="ההתקדמות שלי">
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
            <ContinueCta track={track} next={view.next} started={view.completed > 0 || Boolean(last)} locked={locked} loggedIn={Boolean(user)} />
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

          <Card className="hidden lg:block">
            <p className="mb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">מפת המסלול</p>
            <ol className="relative space-y-3 before:absolute before:inset-y-2 before:start-[7px] before:w-px before:bg-slate-200 dark:before:bg-slate-800">
              {view.modules.map((m) => {
                const complete = m.done === m.lessons.length && m.lessons.length > 0;
                const current = m.slug === openModule && !complete;
                return (
                  <li key={m.slug} className="relative flex items-center gap-3">
                    <span
                      aria-hidden
                      className={cn(
                        "relative z-10 grid size-[15px] shrink-0 place-items-center rounded-full ring-2 ring-white dark:ring-slate-900",
                        complete ? "bg-emerald-500" : current ? "bg-brand-500" : "bg-slate-300 dark:bg-slate-700",
                      )}
                    >
                      {complete && <CheckIcon className="size-2.5 text-white" />}
                    </span>
                    <a
                      href={`#module-${m.slug}`}
                      className={cn(
                        "flex-1 truncate text-sm hover:text-brand-700 dark:hover:text-brand-300",
                        current ? "font-semibold" : "text-slate-600 dark:text-slate-400",
                      )}
                    >
                      {m.title}
                    </a>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {m.done}/{m.lessons.length}
                    </span>
                  </li>
                );
              })}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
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
    return <p className="text-center text-sm text-slate-500 dark:text-slate-400">השיעורים בהכנה. בקרוב!</p>;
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
        className={buttonClass("spark", "w-full py-3 text-base shadow-[0_0_24px_-6px] shadow-spark-400")}
      >
        {started ? "המשך ללמוד" : "להתחיל ללמוד"} ←
      </Link>
      <p className="truncate text-center text-xs text-slate-500 dark:text-slate-400">
        הבא בתור: {next.number} {next.title}
      </p>
      {!loggedIn && (
        <Link
          href={`/login?callbackUrl=/tracks/${track.slug}`}
          className="block text-center text-xs font-medium text-brand-700 dark:text-brand-300"
        >
          התחברות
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
  reached,
  video,
}: {
  track: string;
  module: ModuleView;
  /** A course unit ("יחידה 7") rather than a module of a track. */
  unit: boolean;
  /** Slug of the track made of a course app that this is a chapter of. */
  chapterOf?: string;
  defaultOpen: boolean;
  /** The track's line is lit as far as here. */
  reached: boolean;
  /** Its lessons can be watched. */
  video: { lessons: number; minutes: number } | null;
}) {
  const locked = m.locked;
  const complete = m.lessons.length > 0 && m.done === m.lessons.length;
  const inProgress = !complete && m.done > 0;
  const isChapter = Boolean(chapterOf) && m.lessons.length > 1;
  const comingSoon = m.lessons.every((l) => l.state === "soon");
  return (
    <details
      id={`module-${m.slug}`}
      data-node={reached ? "" : "off"}
      open={defaultOpen}
      className={cn(
        "group scroll-mt-20 rounded-(--radius-card) bg-white ring-1 ring-slate-200 transition open:shadow-sm dark:bg-slate-900 dark:ring-slate-800",
        defaultOpen && "open:ring-brand-300 dark:open:ring-brand-800",
      )}
    >
      <summary className={cn("flex cursor-pointer list-none gap-4 p-5 [&::-webkit-details-marker]:hidden", video ? "items-start" : "items-center")}>
        <span
          aria-hidden
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold",
            complete
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300",
          )}
        >
          {complete ? <CheckIcon className="size-5" /> : m.label}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">
            {chapterOf && !isChapter ? "" : `${unit ? "יחידה" : isChapter ? "פרק" : "מודול"} ${m.label}: `}
            <EditText kind="module" id={`${track}/${m.slug}`} field="title">{m.title}</EditText> {m.heldBack && <HiddenBadge item={{ public: false }} />}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {m.lessons.length === 1 ? "שיעור אחד" : `${m.lessons.length} שיעורים`}{m.minutes > 0 && ` · ${formatDuration(m.minutes)}`}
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
        ) : comingSoon ? (
          <Badge>בקרוב</Badge>
        ) : unit && m.preview ? (
          <Badge tone="success">פתוח לנרשמים</Badge>
        ) : null}
        <ChevronIcon className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>

      <div className="px-5 pb-5">
        <ItemTools kind="module" id={`${track}/${m.slug}`} title={m.title} label={unit ? "הגדרות היחידה" : "הגדרות המודול"} className="mb-3" />
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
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
        <ol className="relative space-y-2 before:absolute before:inset-y-4 before:start-[15px] before:w-0.5 before:rounded-full before:bg-slate-100 dark:before:bg-slate-800">
          {m.lessons.map((l) => (
            <Fragment key={l.slug}>
              {l.chapter && (
                <li className="relative bg-white pt-3 pb-1 first:pt-0 dark:bg-slate-900">
                  <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">{l.chapter}</h4>
                </li>
              )}
              <LessonRow lesson={l} locked={locked} tools={<ItemTools kind="lesson" id={l.href.slice("/tracks/".length)} title={l.title} />} />
            </Fragment>
          ))}
        </ol>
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

function LessonRow({ lesson: l, locked, tools }: { lesson: LessonView; locked: boolean; tools: ReactNode }) {
  const clickable = l.state !== "soon";
  const id = l.href.slice("/tracks/".length);
  const isNext = l.state === "next" && !locked;
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="me-2 text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">{l.number}</span>
        <span className={cn("font-medium", l.state === "soon" && "text-slate-500 dark:text-slate-400", l.state === "done" && "text-slate-600 dark:text-slate-400")}>
          <EditText kind="lesson" id={id} field="title">{l.title}</EditText>
        </span>
        {l.heldBack && (
          <span className="ms-2 inline-block">
            <HiddenBadge item={{ public: false }} />
          </span>
        )}
        {l.state === "done" && <span className="sr-only"> (הושלם)</span>}
        {isNext && (
          <span className="ms-2 inline-block whitespace-nowrap rounded-full bg-spark-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">הבא בתור</span>
        )}
        {l.state === "soon" && l.summary && (
          <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400"><EditText kind="lesson" id={id} field="summary">{l.summary}</EditText></span>
        )}
      </span>
      {l.state === "soon" ? (
        <Badge>בקרוב</Badge>
      ) : (
        l.minutes !== null && (
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
              l.state === "done"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
            )}
          >
            {l.minutes} דק׳
          </span>
        )
      )}
    </>
  );
  const rowClass = cn(
    "flex flex-1 items-center gap-3 rounded-xl px-4 py-3 ring-1 transition",
    isNext
      ? "bg-spark-300/10 ring-spark-400 dark:bg-spark-400/10"
      : "bg-slate-50 ring-transparent dark:bg-slate-800/50",
    clickable && !isNext && "hover:bg-brand-50 hover:ring-brand-200 dark:hover:bg-brand-950/40 dark:hover:ring-brand-900",
  );
  return (
    <li className="relative flex items-center gap-3">
      <StatusNode state={l.state} locked={locked} />
      {clickable ? (
        <CardLink href={l.href} label={l.title} className={rowClass}>
          {body}
        </CardLink>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
      {tools}
    </li>
  );
}

function StatusNode({ state, locked }: { state: LessonState; locked: boolean }) {
  const base = "relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-white dark:ring-slate-900";
  if (state === "done")
    return (
      <span aria-hidden className={cn(base, "bg-emerald-500 text-white")}>
        <CheckIcon className="size-4" />
      </span>
    );
  if (locked && state !== "soon")
    return (
      <span aria-hidden className={cn(base, "bg-slate-100 text-sm dark:bg-slate-800")}>
        🔒
      </span>
    );
  if (state === "next")
    return (
      <span aria-hidden className={cn(base, "bg-brand-600 text-white")}>
        <span className="absolute inset-0 rounded-full bg-brand-500/50 motion-safe:animate-ping" />
        <PlayIcon className="relative size-3.5" />
      </span>
    );
  if (state === "open")
    return (
      <span aria-hidden className={cn(base, "bg-white dark:bg-slate-900")}>
        <span className="size-3 rounded-full border-2 border-brand-400" />
      </span>
    );
  return (
    <span aria-hidden className={cn(base, "bg-slate-50 dark:bg-slate-900")}>
      <span className="size-2 rounded-full bg-slate-300 dark:bg-slate-700" />
    </span>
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

function MetaChip({ children }: { children: ReactNode }) {
  return <li className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">{children}</li>;
}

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
