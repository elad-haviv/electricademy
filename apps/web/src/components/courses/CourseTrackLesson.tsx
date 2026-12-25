import Link from "next/link";
import { notFound } from "next/navigation";
import type { Track } from "@electricademy/content";
import { CoursePlayer } from "@/components/courses/CoursePlayer";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Paywall } from "@/components/Paywall";
import { findCourse, getCourseAccess } from "@/lib/courses/access";
import { loadProgress } from "@/lib/courses/progressStore";
import { doneLessons, hashOf, lastPlace, placeHref, toolTitle, TOOLS_MODULE, type Place } from "@/lib/courses/trackPlaces";
import { canView } from "@/lib/visibility";

/** The title of a page of a track made of a course, or null when there is no such page. */
export function courseLessonTitle(track: Track, module: string, lesson: string): string | null {
  if (module === TOOLS_MODULE) return toolTitle(track.course!, track.modules, lesson);
  return track.modules.find((m) => m.slug === module)?.lessons.find((l) => l.slug === lesson)?.title ?? null;
}

/** A lesson (or a tool) of a track made of a course app: the player for those who may take the course, the paywall for others. */
export async function CourseTrackLesson({ track, place }: { track: Track; place: Place }) {
  const course = await findCourse(track.course!);
  const title = courseLessonTitle(track, place.module, place.lesson);
  if (!course || !title || !(await canView(track))) notFound();
  // the course's own check, the one its files are behind
  const access = await getCourseAccess(course);
  if (access.status === "hidden") notFound();

  if (access.status !== "ok") {
    return (
      <article className="mx-auto max-w-3xl">
        <nav aria-label="פירורי לחם" className="text-sm text-slate-500 dark:text-slate-400">
          <Link href={`/tracks/${track.slug}`} className="text-brand-700 dark:text-brand-300">
            {track.title}
          </Link>
        </nav>
        <HiddenBadge item={track} />
        <h1 className="mt-2 mb-8 text-3xl font-extrabold tracking-tight">{title}</h1>
        <Paywall title="המסלול פתוח למנויי Pro" loggedIn={access.status === "locked"} callbackUrl={placeHref(track.slug, place)} />
      </article>
    );
  }

  const state = await loadProgress(access.user.id, course.slug);
  // back to the screen they stopped at, when it is in this lesson and the address does not name one
  const last = lastPlace(state);
  const screen = place.screen ?? (last?.module === place.module && last.lesson === place.lesson ? last.screen : undefined);
  return (
    <CoursePlayer
      track={{ slug: track.slug, title: track.title, public: track.public }}
      course={course.slug}
      appHref={course.appHref}
      modules={track.modules.map((m) => ({ slug: m.slug, label: m.label, title: m.title, lessons: m.lessons.map((l) => ({ slug: l.slug, title: l.title, minutes: l.minutes })) }))}
      initialHash={hashOf(course.slug, { ...place, screen })!}
      initialDone={[...doneLessons(state, track.modules, course.finalPass)]}
      finalPass={course.finalPass}
    />
  );
}
