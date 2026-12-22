import outline from "./building-maintenance.json";

/** Self-contained courses served from /public/course-app, each with a landing page under /courses. */
export const MAINTENANCE_COURSE = {
  slug: "building-maintenance",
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
