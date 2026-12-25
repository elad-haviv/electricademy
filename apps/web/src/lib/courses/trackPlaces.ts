import type { Module } from "@electricademy/content";
import { FINAL_PASS, QUIZ_PASS, type CourseState } from "./progress";

/**
 * A track made of a course app (`Track.course`) shows the course's own screens. This maps the two address systems:
 * a page of the site, /tracks/<track>/<module>/<lesson>[?screen=n], and a route of the course app, #/ch/3/s/2/1.
 * Pure, and used in the browser too.
 */

/** What a course has beside its chapters, under /tracks/<track>/tools/<tool>. */
export const TOOLS_MODULE = "tools";
export const COURSE_TOOLS: Record<string, { title: string; hash: string }> = {
  review: { title: "חזרה יומית", hash: "#/review" },
  glossary: { title: "מילון מונחים", hash: "#/glossary" },
  search: { title: "חיפוש", hash: "#/search" },
  diagnostic: { title: "מבחן אבחון", hash: "#/diagnostic" },
  record: { title: "התקדמות ורשומת סיום", hash: "#/progress" },
  about: { title: "על הקורס", hash: "#/about" },
};
/** The page of the building or the plant that goes with the course: its name and its route differ. */
export const COURSE_CASE: Record<string, { title: string; hash: string }> = {
  "building-maintenance": { title: "הבניין המלווה", hash: "#/building" },
  "high-voltage": { title: "המפעל המלווה", hash: "#/case" },
};

export interface Place {
  module: string;
  lesson: string;
  /** Screen of a segment, from 1. */
  screen?: number;
}

/** The course route of a page, or null when the course has no such page. */
export function hashOf(course: string, { module, lesson, screen }: Place): string | null {
  if (module === "finish") return lesson === "final" ? "#/final" : null;
  if (module === TOOLS_MODULE) {
    if (lesson === "case") return COURSE_CASE[course]?.hash ?? null;
    const chapter = /^(chapter|cards)-(\d{1,2})$/.exec(lesson);
    if (chapter) return chapter[1] === "cards" ? `#/cards/${chapter[2]}` : `#/ch/${chapter[2]}`;
    return Object.hasOwn(COURSE_TOOLS, lesson) ? COURSE_TOOLS[lesson]!.hash : null;
  }
  const ch = /^ch-(\d{1,2})$/.exec(module)?.[1];
  if (!ch) return null;
  if (lesson === "quiz") return `#/ch/${ch}/quiz`;
  const part = /^([sp])-(\d{1,2})$/.exec(lesson);
  if (!part) return null;
  return part[1] === "s" ? `#/ch/${ch}/s/${part[2]}/${screen ?? 1}` : `#/ch/${ch}/p/${part[2]}`;
}

/** The page of a course route, or null for what the track page itself replaces (the course's home and chapter list). */
export function placeOf(course: string, hash: string): Place | null {
  const route = hash.replace(/^#/, "").split("?")[0]!;
  const m = /^\/(ch|cards)\/(\d+)(?:\/(s|p|quiz)(?:\/(\d+))?(?:\/(\d+))?)?$/.exec(route);
  if (m) {
    const [, kind, ch, sub, n, screen] = m;
    if (kind === "cards") return { module: TOOLS_MODULE, lesson: `cards-${ch}` };
    if (sub === "quiz") return { module: `ch-${ch}`, lesson: "quiz" };
    if (sub && n) return { module: `ch-${ch}`, lesson: `${sub}-${n}`, ...(sub === "s" ? { screen: Number(screen ?? 1) } : {}) };
    return { module: TOOLS_MODULE, lesson: `chapter-${ch}` };
  }
  if (route === "/final") return { module: "finish", lesson: "final" };
  if (`#${route}` === COURSE_CASE[course]?.hash) return { module: TOOLS_MODULE, lesson: "case" };
  const tool = Object.entries(COURSE_TOOLS).find(([, t]) => t.hash === `#${route}`);
  return tool ? { module: TOOLS_MODULE, lesson: tool[0] } : null;
}

/** Title of a tools page, or null when there is no such page. */
export function toolTitle(course: string, modules: readonly Pick<Module, "slug" | "title">[], lesson: string): string | null {
  if (lesson === "case") return COURSE_CASE[course]?.title ?? null;
  const of = /^(chapter|cards)-(\d{1,2})$/.exec(lesson);
  if (of) {
    const chapter = modules.find((m) => m.slug === `ch-${of[2]}`);
    return chapter ? `${of[1] === "cards" ? "כרטיסיות" : "על הפרק"}: ${chapter.title}` : null;
  }
  return Object.hasOwn(COURSE_TOOLS, lesson) ? COURSE_TOOLS[lesson]!.title : null;
}

export function placeHref(track: string, place: Place): string {
  return `/tracks/${track}/${place.module}/${place.lesson}${place.screen && place.screen > 1 ? `?screen=${place.screen}` : ""}`;
}

type ProgressPart = Pick<CourseState, "segDone" | "practice" | "quiz" | "final" | "last">;

/** Is the lesson done, by the course's own rules? */
export function isLessonDone(state: ProgressPart, module: string, lesson: string, finalPass = FINAL_PASS): boolean {
  if (module === "finish") return !!state.final && state.final.best >= finalPass;
  const ch = module.slice(3);
  if (lesson === "quiz") return (state.quiz[ch]?.best ?? 0) >= QUIZ_PASS;
  const n = Number(lesson.slice(2));
  // the course counts practices from 0
  return lesson.startsWith("s-") ? !!state.segDone[`${ch}.${n}`] : !!state.practice[`${ch}-${n - 1}`];
}

/** "<module>/<lesson>" of everything that is done. */
export function doneLessons(state: ProgressPart | null, modules: readonly { slug: string; lessons: readonly { slug: string }[] }[], finalPass = FINAL_PASS): Set<string> {
  const done = new Set<string>();
  if (state) for (const m of modules) for (const l of m.lessons) if (isLessonDone(state, m.slug, l.slug, finalPass)) done.add(`${m.slug}/${l.slug}`);
  return done;
}

/** Where the learner stopped reading. */
export function lastPlace(state: Pick<CourseState, "last"> | null): Place | null {
  return state?.last ? { module: `ch-${state.last.ch}`, lesson: `s-${state.last.seg + 1}`, screen: state.last.scr + 1 } : null;
}

/** Flashcards that come up again today. `now` in ms; the course counts days in the learner's time, here Israel's. */
export function dueCards(state: Pick<CourseState, "cards"> | null, now = Date.now()): number {
  if (!state) return 0;
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(now).split("-").map(Number) as [number, number, number];
  const today = Date.UTC(y, m - 1, d) / 86_400_000;
  return Object.values(state.cards).filter((c) => c.due <= today).length;
}
