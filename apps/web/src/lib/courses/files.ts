/**
 * Which files of a course app may be served, and as what. The course apps live in content/courses/<slug>
 * (not in public/), and app/course-app/<slug>/[[...path]]/route.ts hands them out to learners who may take
 * the course. This part is pure, so the tests can throw odd paths at it.
 */

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
};

/** One path segment: starts with a letter or a digit, so no "..", no dot files and nothing encoded. */
const SEGMENT = /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*$/i;

export interface CourseFile {
  /** Path inside the course folder, with forward slashes. */
  rel: string;
  type: string;
  /** The page itself (index.html), as opposed to something the page loads. */
  page: boolean;
}

/** The file a request path stands for, or null when the path is not one a course app uses. */
export function courseFile(segments: readonly string[] | undefined): CourseFile | null {
  if (!segments || segments.length === 0 || segments.length > 3) return null;
  if (!segments.every((s) => s.length <= 64 && SEGMENT.test(s))) return null;
  const rel = segments.join("/");
  const type = TYPES[rel.slice(rel.lastIndexOf(".") + 1).toLowerCase()];
  if (!type || !rel.includes(".")) return null;
  return { rel, type, page: rel === "index.html" };
}

/**
 * How long the learner's own browser may keep a file. Always "private": the files are behind a subscription,
 * so a shared cache (Cloudflare) must never keep a copy and hand it to someone else.
 */
export function courseCacheControl(file: CourseFile, versioned: boolean): string {
  if (file.page) return "private, no-cache";
  if (versioned) return "private, max-age=31536000, immutable";
  return "private, max-age=86400";
}
