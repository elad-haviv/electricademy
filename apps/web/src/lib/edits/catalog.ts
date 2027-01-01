import "server-only";
import { cache } from "react";
import * as repo from "@electricademy/content";
import type { ArticleCategory, ArticleDoc, LessonDoc, LessonRef, Module, Track } from "@electricademy/content";
import { COURSES, type Course } from "../courses";
import { SITE_IMAGES, SITE_TEXTS, type SiteImageKey, type SiteTextKey } from "../siteTexts";
import { editKey, PRICE_TAG, type ArticleMeta, type EditField, type EditKind } from "./keys";
import { mergeBody } from "./mdx";
import { applyOrder, resolveField } from "./resolve";
import { readEdit, readEdits, type EditMap } from "./store";

/**
 * The site's content as visitors get it: the repository's, with what the owner changed from the site on top.
 * Pages read tracks, lessons, articles and courses from here, never straight from @electricademy/content
 * (an ESLint rule keeps it so). See docs/ARCHITECTURE.md, "Editing from the site".
 */

/** Applies the published edits of one item. A server that does not know what the owner hid shows nothing as public. */
function overlay(edits: EditMap, known: boolean, kind: EditKind, id: string) {
  return <T>(field: EditField, base: T): T => {
    if (field === "public" && !known) return false as T;
    return resolveField(edits.get(editKey(kind, id, field)), base).value;
  };
}

/** Free or Pro is the track's own to say, unless it is sold on its own or made of a course. */
export const hasOwnTier = (t: Track) => !t.feature && !t.course;

/** The tags of an item, in order. PRICE_TAG stands for "Pro" or "חינם". */
export async function tagsOf(kind: "track" | "article" | "course" | "sim", id: string): Promise<string[]> {
  return resolveField((await readEdits()).edits.get(editKey(kind, id, "tags")), kind === "article" ? [] : [PRICE_TAG]).value;
}

/** The picture at the top of one of the site's own pages; "" when the owner took it off. */
export async function siteImage(id: SiteImageKey): Promise<string> {
  return resolveField<string>((await readEdits()).edits.get(editKey("banner", id, "image")), SITE_IMAGES[id].src).value;
}

/** What PageBanner needs for one of the site's own pages: the picture, or the 3D in its place as long as the owner did not change it. */
export async function siteBanner(id: SiteImageKey) {
  const image = await siteImage(id);
  const own = SITE_IMAGES[id];
  return { image, imageOf: { kind: "banner", id } as const, stage: image === own.src && "stage" in own ? own.stage : undefined };
}

/** The texts of an item, only the ones it has. */
function withTexts<T extends object>(item: T, fields: readonly (keyof T & EditField)[], get: ReturnType<typeof overlay>): T {
  const texts = fields.map((f) => [f, get(f, item[f])]).filter(([, value]) => value !== undefined);
  return { ...item, ...Object.fromEntries(texts) };
}

const lessonRef = (edits: EditMap, known: boolean, id: string, l: LessonRef): LessonRef => {
  const get = overlay(edits, known, "lesson", id);
  return { ...withTexts(l, ["title", "summary"], get), public: get("public", l.public !== false) };
};

export const getTracks = cache(async (): Promise<Track[]> => {
  const { edits, known } = await readEdits();
  return repo.TRACKS.map((t): Track => {
    const get = overlay(edits, known, "track", t.slug);
    const modules = t.modules.map((m): Module => {
      const id = `${t.slug}/${m.slug}`;
      const of = overlay(edits, known, "module", id);
      return {
        ...withTexts(m, ["title", "description"], of),
        public: of("public", m.public !== false),
        lessons: applyOrder(m.lessons, orderOf(edits, "module", id)).map((l) => lessonRef(edits, known, `${id}/${l.slug}`, l)),
      };
    });
    return {
      ...withTexts(t, ["title", "description", "audience", "image"], get),
      tier: hasOwnTier(t) ? get("tier", t.tier) : t.tier,
      public: get("public", t.public === true),
      modules: applyOrder(modules, orderOf(edits, "track", t.slug)),
    };
  });
});

const orderOf = (edits: EditMap, kind: EditKind, id: string) => (edits.get(editKey(kind, id, "order"))?.value ?? undefined) as string[] | undefined;

export const getTrack = async (slug: string): Promise<Track | undefined> => (await getTracks()).find((t) => t.slug === slug);

export async function getModule(trackSlug: string, moduleSlug: string): Promise<{ track: Track; module: Module } | undefined> {
  const track = await getTrack(trackSlug);
  const found = track?.modules.find((m) => m.slug === moduleSlug);
  return track && found ? { track, module: found } : undefined;
}

/** A text as visitors get it, and the places where the repository and the owner both changed it. */
export async function resolveBody(kind: "lesson" | "article", id: string, base: string) {
  const edit = await readEdit(editKey(kind, id, "body"));
  if (typeof edit?.value !== "string") return { text: base, conflicts: [] };
  return mergeBody(edit.value, typeof edit.base === "string" ? edit.base : "", base);
}

export async function getLesson(track: string, module: string, lesson: string): Promise<LessonDoc | null> {
  const doc = repo.getLesson(track, module, lesson);
  if (!doc) return null;
  const { edits, known } = await readEdits();
  const id = `${track}/${module}/${lesson}`;
  return {
    frontmatter: withTexts(doc.frontmatter, ["title", "summary"], overlay(edits, known, "lesson", id)),
    body: (await resolveBody("lesson", id, doc.body)).text,
  };
}

/** The articles as the repository has them, and those that were created on the site and are not in it. */
export const listBaseArticles = cache(async (): Promise<ArticleDoc[]> => {
  const inRepo = repo.listArticles();
  const slugs = new Set(inRepo.map((a) => a.slug));
  const made = [...(await readEdits()).edits.values()].flatMap((e): ArticleDoc[] => {
    const slug = /^article:([a-z0-9-]+)#created$/.exec(e.key)?.[1];
    if (!slug || slugs.has(slug) || !e.value) return [];
    const meta = e.value as ArticleMeta;
    return [{ slug, ...meta, category: meta.category as ArticleCategory }];
  });
  return [...inRepo, ...made].sort((a, b) => b.date.localeCompare(a.date));
});

export const listArticles = cache(async (): Promise<ArticleDoc[]> => {
  const { edits, known } = await readEdits();
  return (await listBaseArticles()).map((a) => {
    const get = overlay(edits, known, "article", a.slug);
    return { ...withTexts(a, ["title", "summary", "author", "image"], get), writer: get("writer", a.writer ?? ""), public: get("public", a.public === true) };
  });
});

export async function getArticle(slug: string): Promise<{ meta: ArticleDoc; body: string } | null> {
  const meta = (await listArticles()).find((a) => a.slug === slug);
  if (!meta) return null;
  return { meta, body: (await resolveBody("article", slug, repo.getArticle(slug)?.body ?? "")).text };
}

export const getCourses = cache(async (): Promise<Course[]> => {
  const { edits, known } = await readEdits();
  return COURSES.map((c) => {
    const get = overlay(edits, known, "course", c.slug);
    return { ...c, title: get<string>("title", c.title), description: get<string>("description", c.description), image: get<string>("image", c.image), public: get("public", c.public) } as unknown as Course;
  });
});

export const getCourse = async (slug: string): Promise<Course | null> => (await getCourses()).find((c) => c.slug === slug) ?? null;

/** Simulators are registered in the database by the seed, which rewrites them on every deployment: edits go on top. */
export async function withSimEdits<T extends { slug: string; name: string; description: string; public: boolean; tier: string }>(rows: readonly T[]): Promise<T[]> {
  const { edits, known } = await readEdits();
  return rows.map((s) => {
    const get = overlay(edits, known, "sim", s.slug);
    return { ...s, name: get("title", s.name), description: get("description", s.description), tier: get("tier", s.tier), public: get("public", s.public) };
  });
}

export async function siteText(key: SiteTextKey): Promise<string> {
  return resolveField<string>((await readEdits()).edits.get(editKey("site", key, "text")), SITE_TEXTS[key].text).value;
}

export async function siteTexts(): Promise<Record<SiteTextKey, string>> {
  const { edits } = await readEdits();
  return Object.fromEntries(
    Object.entries(SITE_TEXTS).map(([key, t]) => [key, resolveField<string>(edits.get(editKey("site", key, "text")), t.text).value]),
  ) as Record<SiteTextKey, string>;
}
