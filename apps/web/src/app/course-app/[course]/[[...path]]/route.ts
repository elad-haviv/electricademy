import fs from "node:fs/promises";
import path from "node:path";
import { contentRoot } from "@electricademy/content";
import { findCourse, getCourseAccess } from "@/lib/courses/access";
import { courseCacheControl, courseFile } from "@/lib/courses/files";

/**
 * GET /course-app/<course>/<file>
 * Serves a course app (a static site of its own, kept in content/courses/<course>, not in public/) to
 * learners who may take the course. Everyone else is sent from the page itself to the course's landing
 * page, and gets a plain 404 for every other file, so the lessons, the quizzes and their answers are not
 * readable without a subscription. A course that is not public yet is a 404 throughout. Responses are "private": a shared cache must never keep a copy.
 *
 * index.html?embed=1 is the page inside a track's player (components/courses/CoursePlayer.tsx): the same course
 * without its own bars, which the player replaces.
 */
// only inside the frame: a link of it opened in a new tab is the whole course, with its bars
const EMBED_HEAD = `<script>if(self!==top)document.documentElement.classList.add("embed")</script>
<style>.embed :is(.hostbar,.top,.rail,.bnav){display:none!important}
.embed .footer-bar{bottom:0!important;inset-inline-start:0!important;padding-bottom:calc(10px + env(safe-area-inset-bottom))!important}
.embed .has-footer main{padding-bottom:110px!important}.embed .sw-fig{top:12px!important}</style>`;

export async function GET(request: Request, ctx: { params: Promise<{ course: string; path?: string[] }> }) {
  const { course: slug, path: segments } = await ctx.params;
  const closed = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const notFound = () => new Response("Not found", { status: 404, headers: closed });
  const redirect = (to: string) => new Response(null, { status: 307, headers: { ...closed, Location: to } });

  const course = await findCourse(slug);
  if (!course) return notFound();
  const access = await getCourseAccess(course);
  if (access.status === "hidden") return notFound();
  // the bare folder: relative links in the page only work from index.html
  if (!segments?.length) return redirect(course.appHref);
  const file = courseFile(segments);
  if (!file) return notFound();

  if (access.status !== "ok") return file.page ? redirect(course.href) : notFound();

  const root = path.join(contentRoot(), "courses", course.slug);
  const body = await fs.readFile(path.join(root, file.rel)).catch(() => null);
  if (!body) return notFound();
  const embed = file.page && new URL(request.url).searchParams.has("embed");
  return new Response(embed ? body.toString("utf8").replace("</head>", `${EMBED_HEAD}\n</head>`) : new Uint8Array(body), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": courseCacheControl(file, new URL(request.url).searchParams.has("v")),
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      // other sites cannot embed the course or load its files
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}
