import "server-only";
import { can } from "@electricademy/auth";
import type { Publishable } from "@electricademy/content";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { canView } from "@/lib/visibility";
import { COURSE_FEATURE, COURSES } from ".";

export type CourseAccess =
  | { status: "ok"; user: { id: string; name: string | null; email: string | null } }
  /** The course is not public yet: to this person it does not exist. */
  | { status: "hidden" }
  /** Not signed in. */
  | { status: "anonymous" }
  /** Signed in, without the subscription the courses need. */
  | { status: "locked"; user: { id: string; name: string | null; email: string | null } };

/**
 * May the person behind this request take the course? The one check behind the course page, the course
 * app's files and the progress API, so the three can never disagree.
 */
export async function getCourseAccess(course: Publishable): Promise<CourseAccess> {
  if (!(await canView(course))) return { status: "hidden" };
  const user = await getSessionUser();
  if (!user) return { status: "anonymous" };
  return can(await getCurrentAccess(), COURSE_FEATURE) ? { status: "ok", user } : { status: "locked", user };
}

export const findCourse = (slug: string) => COURSES.find((c) => c.slug === slug) ?? null;
