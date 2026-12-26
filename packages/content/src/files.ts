import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { getModule, getTrack, isLessonPublic, type LessonRef, type Module, type Track } from "./catalog";
import type { Publishable } from "./visibility";

/** Locates the /content directory: CONTENT_DIR, or the nearest ancestor containing it. */
export function contentRoot(): string {
  if (process.env.CONTENT_DIR) return process.env.CONTENT_DIR;
  let dir = process.cwd();
  for (;;) {
    const candidate = path.join(dir, "content");
    if (fs.existsSync(path.join(candidate, "lessons"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error("Could not locate the content directory; set CONTENT_DIR");
    dir = parent;
  }
}

export interface LessonFrontmatter {
  title: string;
  summary: string;
  minutes: number;
  /** Product slugs to promote contextually, e.g. ["blue-grid"]. */
  promote?: string[];
}

export interface LessonDoc {
  frontmatter: LessonFrontmatter;
  body: string;
}

const SAFE_SEGMENT = /^[a-z0-9-]+$/;

function readMdx<T>(file: string): { frontmatter: T; body: string } | null {
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  return { frontmatter: data as T, body: content };
}

export function getLesson(track: string, module: string, lesson: string): LessonDoc | null {
  if (![track, module, lesson].every((s) => SAFE_SEGMENT.test(s))) return null;
  return readMdx<LessonFrontmatter>(path.join(contentRoot(), "lessons", track, module, `${lesson}.mdx`));
}

/** A lesson of a track made of a course app: it is written, but in the course and not as an MDX file. */
function courseLesson(track: string, module: string, lesson: string) {
  return getTrack(track)?.course ? getModule(track, module)?.module.lessons.find((l) => l.slug === lesson) : undefined;
}

export function hasLesson(track: string, module: string, lesson: string): boolean {
  if (courseLesson(track, module, lesson)) return true;
  if (![track, module, lesson].every((s) => SAFE_SEGMENT.test(s))) return false;
  return fs.existsSync(path.join(contentRoot(), "lessons", track, module, `${lesson}.mdx`));
}

/** Reading time from the lesson's frontmatter (or from the course app), or null if the lesson isn't written yet. */
export function getLessonMinutes(track: string, module: string, lesson: string): number | null {
  const minutes = courseLesson(track, module, lesson)?.minutes ?? getLesson(track, module, lesson)?.frontmatter.minutes;
  return typeof minutes === "number" ? minutes : null;
}

/** How many of the track's lessons are written and open: to visitors, or with what is held back too. */
export function countReadyLessons(track: Track, withHeldBack = false): number {
  return track.modules.reduce(
    (n, m) => n + m.lessons.filter((l) => (withHeldBack || isLessonPublic(track, m, l)) && hasLesson(track.slug, m.slug, l.slug)).length,
    0,
  );
}

export interface LessonPlace {
  module: Module;
  lesson: LessonRef;
}

/**
 * The lessons before and after this one in the order of the track, across its modules. Lessons that are not written
 * yet are passed over, and so are those held back from visitors, unless `withHeldBack`.
 * `moreToCome`: nothing can be opened after this lesson, but the syllabus goes on.
 */
export function lessonNeighbours(track: Track, module: string, lesson: string, withHeldBack = false): { previous?: LessonPlace; next?: LessonPlace; moreToCome: boolean } {
  const all = track.modules.flatMap((m) => m.lessons.map((l): LessonPlace => ({ module: m, lesson: l })));
  const here = all.findIndex((p) => p.module.slug === module && p.lesson.slug === lesson);
  if (here < 0) return { moreToCome: false };
  const ready = (p: LessonPlace) => (withHeldBack || isLessonPublic(track, p.module, p.lesson)) && hasLesson(track.slug, p.module.slug, p.lesson.slug);
  const after = all.slice(here + 1);
  const next = after.find(ready);
  return { previous: all.slice(0, here).reverse().find(ready), next, moreToCome: !next && after.length > 0 };
}

export type ArticleCategory = "power-systems" | "regulations" | "installations" | "innovation" | "news";

export const ARTICLE_CATEGORIES: Record<ArticleCategory, string> = {
  "power-systems": "מערכות הספק",
  regulations: "תקנות ותקינה",
  installations: "מתקנים",
  innovation: "חידושים",
  news: "חדשות",
};

/** An article is shown to everyone only with `public: true` in its frontmatter. */
export interface ArticleFrontmatter extends Publishable {
  title: string;
  summary: string;
  date: string;
  /** Shown when `writer` is not set, or has not chosen a public name yet. */
  author: string;
  /** The site user who wrote it: an id in the user table. */
  writer?: string;
  category: ArticleCategory;
  /** Picture for the article's card, from `public/`. */
  image?: string;
}

export interface ArticleDoc extends ArticleFrontmatter {
  slug: string;
}

/** YAML reads an unquoted date as a Date object, whose text starts with the name of the weekday and cannot be sorted. */
const isoDate = (date: unknown) => (date instanceof Date ? date.toISOString().slice(0, 10) : String(date));

export function listArticles(): ArticleDoc[] {
  const dir = path.join(contentRoot(), "articles");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const slug = f.replace(/\.mdx$/, "");
      const doc = readMdx<ArticleFrontmatter>(path.join(dir, f))!;
      return { slug, ...doc.frontmatter, date: isoDate(doc.frontmatter.date) };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getArticle(slug: string): { meta: ArticleDoc; body: string } | null {
  if (!SAFE_SEGMENT.test(slug)) return null;
  const doc = readMdx<ArticleFrontmatter>(path.join(contentRoot(), "articles", `${slug}.mdx`));
  return doc ? { meta: { slug, ...doc.frontmatter, date: isoDate(doc.frontmatter.date) }, body: doc.body } : null;
}
