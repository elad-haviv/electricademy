import "server-only";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { can, type Access } from "@electricademy/auth";
import { countReadyLessons, hasLesson, isLessonPublic, isPublic, lessonPath, requiredFeature, type Track } from "@electricademy/content";
import type { ExamLevel } from "@electricademy/content/license-exam";
import { getDb, lessonProgress, quizAttempts, simSessions } from "@electricademy/db";
import { homeItems } from "./categories";
import { getLayout } from "./categoryStore";
import { COURSE_FEATURE, type Course } from "./courses";
import { summarize } from "./courses/progress";
import { loadProgress } from "./courses/progressStore";
import { lastPlace, placeHref, placeOf } from "./courses/trackPlaces";
import { getCourses, getTracks } from "./edits/catalog";
import { getLevels } from "./levelStore";
import { planTrack, type TrackPlan } from "./studies";
import { listSimulators } from "./simulators";
import { seesHidden, visibleTo } from "./visibility";

/** A track or a course that the learner started, for the personal area. */
export interface Study extends Omit<TrackPlan, "next"> {
  slug: string;
  title: string;
  image: string;
  public?: boolean;
  /** The page of the track or the course. */
  href: string;
  unit: "lessons" | "chapters";
  percent: number;
  /** `app`: an address outside the Next.js router, for a plain link. */
  next: { title: string; /** The module of a lesson. */ module?: string; href: string; app?: boolean } | null;
  finished: boolean;
  lastAt: Date;
}

/** A course and the track that is made of it share one progress, so they are one study: the track, if the learner sees it. */
async function courseStudy(userId: string, access: Access, course: Course, track: Track | undefined): Promise<Study | null> {
  const state = await loadProgress(userId, course.slug);
  const sum = summarize(state, course);
  if (!state || (!sum.started && !state.last)) return null;
  const open = can(access, COURSE_FEATURE);
  // in the middle of its first part the course counts nothing yet
  const last = lastPlace(state);
  const place = sum.resume ? placeOf(course.slug, sum.resume.hash) : last;
  const hash = sum.resume?.hash ?? (last ? `#/ch/${state.last!.ch}/s/${state.last!.seg + 1}/${last.screen}` : "");
  const chapter = course.chapters.find((c) => c.id === (sum.resume?.chapter ?? state.last?.ch));
  const toFinal = sum.completed === sum.chapters.length && !sum.finished;
  return {
    slug: track?.slug ?? course.slug,
    title: track?.title ?? course.title,
    image: track?.image || course.image,
    public: (track ?? course).public,
    href: track ? `/tracks/${track.slug}` : course.href,
    unit: "chapters",
    done: sum.completed,
    total: sum.chapters.length,
    percent: sum.percent,
    next:
      !open || sum.finished
        ? null
        : toFinal
          ? { title: "מבחן הגמר", ...(track ? { href: placeHref(track.slug, { module: "finish", lesson: "final" }) } : { href: `${course.appHref}#/final`, app: true }) }
          : { title: chapter ? `פרק ${chapter.id}: ${chapter.title}` : course.title, ...(track && place ? { href: placeHref(track.slug, place) } : { href: `${course.appHref}${hash}`, app: true }) },
    locked: !open && !sum.finished,
    more: false,
    finished: sum.finished,
    lastAt: new Date(Math.max(state.last?.t ?? 0, state.started, state.final?.at ?? 0, ...Object.values(state.segDone), ...Object.values(state.quiz).map((q) => q.at ?? 0))),
  };
}

export interface Suggestion {
  track: Track;
  ready: number;
  /** Nothing in it opens without Pro. */
  locked: boolean;
}

/** Everything that the learner started, the latest first, and tracks to begin with. */
export async function getStudies(userId: string, access: Access) {
  const [rows, tracks, courses, admin, layout, { of }] = await Promise.all([
    getDb().select({ path: lessonProgress.lessonPath, at: lessonProgress.completedAt }).from(lessonProgress).where(eq(lessonProgress.userId, userId)).orderBy(desc(lessonProgress.completedAt)),
    getTracks().then(visibleTo),
    getCourses().then(visibleTo),
    seesHidden(),
    getLayout("tracks"),
    getLevels(),
  ]);
  const done = new Set(rows.map((r) => r.path));

  const fromTracks = tracks
    .filter((t) => !t.course)
    .map((track): Study | null => {
      const lessons = track.modules.flatMap((m) =>
        m.lessons.map((l) => ({
          path: lessonPath(track.slug, m.slug, l.slug),
          title: l.title,
          module: m.title,
          ready: (admin || isLessonPublic(track, m, l)) && hasLesson(track.slug, m.slug, l.slug),
          open: can(access, requiredFeature(track, m)),
          optional: m.slug.startsWith("ext-"),
        })),
      );
      const paths = new Set(lessons.map((l) => l.path));
      const latest = rows.find((r) => paths.has(r.path));
      const plan = planTrack(lessons, done, latest?.path);
      if (!plan || !latest) return null;
      return {
        ...plan,
        slug: track.slug,
        title: track.title,
        image: track.image,
        public: track.public,
        href: `/tracks/${track.slug}`,
        unit: "lessons",
        percent: plan.total ? Math.round((plan.done / plan.total) * 100) : 0,
        next: plan.next && { title: plan.next.title, module: lessons.find((l) => l.path === plan.next!.path)?.module, href: `/tracks/${plan.next.path}` },
        finished: plan.done === plan.total && !plan.more,
        lastAt: latest.at,
      };
    });
  const seen = new Set([...tracks.flatMap((t) => t.course ?? []), ...courses.map((c) => c.slug)]);
  // a track may be shown while its course is hidden, so the course is looked up among all of them
  const fromCourses = await Promise.all((await getCourses()).filter((c) => seen.has(c.slug)).map((c) => courseStudy(userId, access, c, tracks.find((t) => t.course === c.slug))));
  const studies = [...fromTracks, ...fromCourses].filter((s) => s !== null).sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime());

  // the owner's order: the tracks of the home page, then from the easiest level up; first what opens for this learner
  const levels = [...new Set(of.values())];
  const rank = (t: Track) => (of.has(t.slug) ? levels.indexOf(of.get(t.slug)!) : levels.length);
  const started = new Set(studies.map((s) => s.slug));
  const suggestions = [...new Set([...homeItems(layout, tracks), ...[...tracks].sort((a, b) => rank(a) - rank(b))])]
    .filter((t) => isPublic(t) && !started.has(t.slug))
    .map((track): Suggestion => ({ track, ready: countReadyLessons(track), locked: !track.modules.some((m) => can(access, requiredFeature(track, m))) }))
    .filter((s) => s.ready > 0)
    .sort((a, b) => Number(a.locked) - Number(b.locked));
  return { studies, suggestions, lessonsDone: rows.length, lessonsThisWeek: rows.filter((r) => r.at.getTime() > Date.now() - 7 * 86_400_000).length };
}

export interface Lab {
  slug: string;
  name: string;
  public: boolean;
  lastAt: Date;
  /** Modules finished. */
  completed: number;
  /** Best progress in a module that is not finished, 0–100. */
  underway: number | null;
}

/** The simulators that the learner opened from the site, the latest first. */
export async function getLabs(userId: string): Promise<{ labs: Lab[]; modulesDone: number }> {
  const byModule = sql<string | null>`${simSessions.payload}->>'module'`;
  const [rows, sims] = await Promise.all([
    getDb()
      .select({
        slug: simSessions.simulatorSlug,
        module: byModule,
        lastAt: sql`max(${simSessions.createdAt})`.mapWith(simSessions.createdAt),
        completed: sql<boolean>`bool_or(${simSessions.event} = 'completed')`,
        percent: sql<number>`coalesce(max((${simSessions.payload}->>'percent')::numeric), 0)::float`,
      })
      .from(simSessions)
      .where(eq(simSessions.userId, userId))
      .groupBy(simSessions.simulatorSlug, byModule),
    listSimulators(),
  ]);
  const labs = sims.flatMap((sim): Lab[] => {
    const own = rows.filter((r) => r.slug === sim.slug);
    if (own.length === 0) return [];
    const underway = own.filter((r) => !r.completed && r.percent > 0).map((r) => r.percent);
    return [
      {
        slug: sim.slug,
        name: sim.name,
        public: sim.public,
        lastAt: new Date(Math.max(...own.map((r) => r.lastAt.getTime()))),
        completed: own.filter((r) => r.completed).length,
        underway: underway.length ? Math.round(Math.max(...underway)) : null,
      },
    ];
  });
  return {
    labs: labs.sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime()),
    // of hidden simulators too: their XP was given
    modulesDone: rows.filter((r) => r.completed).length,
  };
}

const EXAM_KEY = "license-exam:";

/** The latest licensing exams that the learner finished. */
export async function getExams(userId: string) {
  const rows = await getDb()
    .select({ id: quizAttempts.id, key: quizAttempts.quizKey, score: quizAttempts.score, total: quizAttempts.total, at: quizAttempts.createdAt })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), like(quizAttempts.quizKey, `${EXAM_KEY}%`)))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(3);
  return rows.filter((r) => r.total > 0).map(({ key, ...r }) => ({ ...r, level: key.slice(EXAM_KEY.length) as ExamLevel }));
}
