import "server-only";
import { can } from "@electricademy/auth";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { COURSE_FEATURE, COURSES } from ".";

export type CourseAccess =
  | { status: "ok"; user: { id: string; name: string | null; email: string | null } }
  /** Not signed in. */
  | { status: "anonymous" }
  /** Signed in, without the subscription the courses need. */
  | { status: "locked"; user: { id: string; name: string | null; email: string | null } };

/**
 * May the person behind this request take the courses? The one check behind the course page, the course
 * app's files and the progress API, so the three can never disagree.
 */
export async function getCourseAccess(): Promise<CourseAccess> {
  const user = await getSessionUser();
  if (!user) return { status: "anonymous" };
  return can(await getCurrentAccess(), COURSE_FEATURE) ? { status: "ok", user } : { status: "locked", user };
}

export const findCourse = (slug: string) => COURSES.find((c) => c.slug === slug) ?? null;
