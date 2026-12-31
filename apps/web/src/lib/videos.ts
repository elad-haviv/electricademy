import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { can } from "@electricademy/auth";
import { isLessonPublic, requiredFeature, type Module, type Track } from "@electricademy/content";
import { findCourse, getCourseAccess } from "./courses/access";
import { getCurrentAccess, getSessionUser } from "./session";
import { canView, seesHidden } from "./visibility";
import { videoLink, videoRoot } from "./videoLinks";
import { parseVideoInfo, UNIT_FILM, type VideoChapter } from "./videoFiles";

/**
 * Lesson videos: files in a folder outside the repository (a volume in production), one folder per unit:
 * <track>/<module>/<lesson>.mp4 with .jpg, .vtt and .json beside it. A lesson has a video when its .mp4 and .json are
 * there, so a new video needs no deployment. See "Lesson videos" in docs/ARCHITECTURE.md.
 */
export interface LessonVideo {
  lesson: string;
  title: string;
  /** Seconds. */
  duration: number;
  chapters: VideoChapter[];
  size: number;
  src: string;
  poster: string;
  captions: string | null;
}

export interface UnitVideos {
  videos: LessonVideo[];
  /** Seconds, all lessons together. */
  duration: number;
  /** The whole unit in one file, when there is one. */
  film: { src: string; size: number } | null;
}

/**
 * The videos of a unit in the order of its lessons, only of lessons this person may know about; null without any.
 * The addresses are signed: give them only to a person whom videoAccess() lets in.
 */
export const getUnitVideos = cache(async (track: Track, module: Module): Promise<UnitVideos | null> => {
  const dir = path.join(videoRoot(), track.slug, module.slug);
  const files = new Set(await readdir(dir).catch(() => [] as string[]));
  if (!files.size) return null;
  const admin = await seesHidden();
  const href = (file: string, version: number) => `${videoLink(track.slug, module.slug, file)}?v=${Math.round(version).toString(36)}`;
  const videos = (
    await Promise.all(
      module.lessons
        .filter((l) => files.has(`${l.slug}.mp4`) && files.has(`${l.slug}.json`) && (admin || isLessonPublic(track, module, l)))
        .map(async (l): Promise<LessonVideo | null> => {
          const [film, info] = await Promise.all([stat(path.join(dir, `${l.slug}.mp4`)), readFile(path.join(dir, `${l.slug}.json`), "utf8")]);
          const known = parseVideoInfo(info);
          const v = film.mtimeMs;
          return known && { lesson: l.slug, title: l.title, ...known, size: film.size, src: href(`${l.slug}.mp4`, v), poster: href(`${l.slug}.jpg`, v), captions: files.has(`${l.slug}.vtt`) ? href(`${l.slug}.vtt`, v) : null };
        }),
    )
  ).filter((v) => v !== null);
  if (!videos.length) return null;
  // the film holds every lesson, so it is offered only to a person who may see them all
  const all = files.has(`${UNIT_FILM}.mp4`) && (admin || module.lessons.every((l) => isLessonPublic(track, module, l))) ? await stat(path.join(dir, `${UNIT_FILM}.mp4`)) : null;
  return { videos, duration: videos.reduce((n, v) => n + v.duration, 0), film: all && { src: href(`${UNIT_FILM}.mp4`, all.mtimeMs), size: all.size } };
});

/** Is this a video course: does it have a unit whose videos this person may know about? Stops at the first one. */
export const hasVideos = cache(async (track: Track): Promise<boolean> => {
  const units = new Set(await readdir(path.join(videoRoot(), track.slug)).catch(() => [] as string[]));
  for (const m of track.modules) if (units.has(m.slug) && (await getUnitVideos(track, m))) return true;
  return false;
});

/** May this person watch the videos of a unit? The same rule as for its lessons. "hidden": to them it does not exist. */
export async function videoAccess(track: Track, module: Module): Promise<"ok" | "hidden" | "anonymous" | "locked"> {
  if (!(await canView(track))) return "hidden";
  if (track.course) {
    const course = await findCourse(track.course);
    return course ? (await getCourseAccess(course)).status : "hidden";
  }
  if (can(await getCurrentAccess(), requiredFeature(track, module))) return "ok";
  return (await getSessionUser()) ? "locked" : "anonymous";
}
