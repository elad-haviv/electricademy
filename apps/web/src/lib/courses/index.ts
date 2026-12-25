import type { Feature } from "@electricademy/auth";
import outline from "./building-maintenance.json";
import hvOutline from "./high-voltage.json";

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
  /** Passing score of the final exam, as in the course app. */
  finalPass: 70,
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

export const HIGH_VOLTAGE_COURSE = {
  slug: "high-voltage",
  public: false as boolean,
  title: "מערכות מתח גבוה: תפעול, מיתוג ובטיחות",
  audience: "חשמלאים וצוותי אחזקה",
  description:
    "קורס עצמי על מתקן מתח גבוה של צרכן: מסדרים, שנאים, כבלים, הגנות, מיתוג בטוח, אחזקה ותקלות. הכנה לקורס תפעול מפוקח, או רענון.",
  image: "/images/courses/high-voltage.webp",
  finalPass: 80,
  href: "/courses/high-voltage",
  appHref: "/course-app/high-voltage/index.html",
  parts: [
    { title: "יסודות ובטיחות", from: 1, to: 5 },
    { title: "הציוד", from: 6, to: 11 },
    { title: "הגנות", from: 12, to: 13 },
    { title: "תפעול בטוח", from: 14, to: 15 },
    { title: "אחזקה ותקלות", from: 16, to: 18 },
  ],
  ...hvOutline,
} as const;

export const COURSES = [MAINTENANCE_COURSE, HIGH_VOLTAGE_COURSE];

export type Course = (typeof COURSES)[number];
