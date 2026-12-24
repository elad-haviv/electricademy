import type { Feature } from "@electricademy/auth";
import outline from "./building-maintenance.json";

/** What a learner needs in order to take the courses: the Pro plan. */
export const COURSE_FEATURE: Feature = "lessons.advanced";

/**
 * Self-contained course apps, each with a landing page under /courses. The app itself is kept in
 * content/courses/<slug> and served to subscribers only, by app/course-app/[course]/[[...path]]/route.ts.
 */
export const MAINTENANCE_COURSE = {
  slug: "building-maintenance",
  /** true = shown to everyone; false = only admins see it (lib/visibility.ts). A new course starts with false. */
  public: true as boolean,
  title: "ניהול אחזקת מבנים",
  audience: "מנהלי אחזקה ואחראי מבנים",
  description:
    "קורס עצמי למנהלי אחזקה: מדיניות, תקציב ותכנון, מערכות הבניין, קבלנים ובדיקות חובה. במסגרת ת״י 1525, ניהול תחזוקת בניינים.",
  image: "/images/courses/building-maintenance.webp",
  href: "/courses/building-maintenance",
  appHref: "/course-app/building-maintenance/index.html",
  parts: [
    { title: "יסודות", from: 1, to: 5 },
    { title: "מערכות הבניין", from: 6, to: 11 },
    { title: "תכנון ומשאבים", from: 12, to: 15 },
    { title: "ביצוע ובקרה", from: 16, to: 20 },
  ],
  ...outline,
} as const;

export const COURSES = [MAINTENANCE_COURSE];
