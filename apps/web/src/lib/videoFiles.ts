/** Names, sizes and times of the lesson videos. Pure, so it is tested without a disk. */

/** The files a lesson video is made of: the film, its poster, its captions and what is known about it. */
export const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  jpg: "image/jpeg",
  vtt: "text/vtt; charset=utf-8",
  json: "application/json",
};
/** The film of a whole unit, for keeping on the device: a lesson cannot have this name. */
export const UNIT_FILM = "_unit";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The parts of a video file's address, or null when it is not one. Nothing else ever becomes a path on the disk. */
export function parseVideoFile(track: string, module: string, file: string): { lesson: string; ext: string } | null {
  const [lesson = "", ext = "", ...rest] = file.split(".");
  if (rest.length || !Object.hasOwn(VIDEO_TYPES, ext) || !SLUG.test(track) || !SLUG.test(module)) return null;
  if (lesson === UNIT_FILM ? ext !== "mp4" : !SLUG.test(lesson)) return null;
  return { lesson, ext };
}

export interface VideoChapter {
  t: number;
  title: string;
}

/** Reads the .json beside a film; null when it does not say how long the film is. */
export function parseVideoInfo(text: string): { duration: number; chapters: VideoChapter[] } | null {
  try {
    const { duration, chapters } = JSON.parse(text) as { duration?: unknown; chapters?: unknown };
    if (typeof duration !== "number" || !(duration > 0)) return null;
    const list = Array.isArray(chapters) ? (chapters as Partial<VideoChapter>[]) : [];
    return { duration, chapters: list.filter((c): c is VideoChapter => typeof c?.t === "number" && typeof c.title === "string") };
  } catch {
    return null;
  }
}

/** 187 seconds is "3:07". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
}

export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))}MB`;
