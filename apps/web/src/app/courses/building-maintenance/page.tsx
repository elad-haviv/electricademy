import type { Metadata } from "next";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { CourseProgressConsent } from "@/components/courses/CourseProgressConsent";
import { PageBanner } from "@/components/PageBanner";
import { MAINTENANCE_COURSE as course } from "@/lib/courses";

export const metadata: Metadata = { title: course.title, description: course.description };

const FACTS = [
  [String(course.chapters.length), "פרקים"],
  [`כ־${course.hours}`, "שעות לימוד"],
  [String(course.practices), "תרגולים אינטראקטיביים"],
  [String(course.cards), "כרטיסיות לחזרה"],
] as const;

export default function MaintenanceCoursePage() {
  return (
    <div className="space-y-8">
      <PageBanner
        title={course.title}
        subtitle={course.description}
        image={course.image}
        eyebrow={
          <div>
            <Badge tone="success">חינם</Badge>
          </div>
        }
      >
        <div className="mt-3 flex flex-wrap gap-3">
          {/* The course is a static app outside the Next.js router, so these are plain links. */}
          <a href={course.appHref} className={buttonClass("spark", "px-6 py-3 text-base")}>
            כניסה לקורס
          </a>
          <a href={`${course.appHref}#/diagnostic`} className={buttonClass("secondary", "px-6 py-3 text-base")}>
            מבחן אבחון קצר
          </a>
        </div>
      </PageBanner>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {FACTS.map(([value, label]) => (
          <Card key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="text-2xl font-black">{value}</dd>
          </Card>
        ))}
      </dl>

      <section>
        <h2 className="mb-4 text-2xl font-black">תוכנית הקורס</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {course.parts.map((part) => (
            <Card key={part.title}>
              <h3 className="font-bold">{part.title}</h3>
              <ol className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {course.chapters
                  .filter((c) => c.id >= part.from && c.id <= part.to)
                  .map((c) => (
                    <li key={c.id}>
                      <a href={`${course.appHref}#/ch/${c.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:underline">
                        <span className="w-6 shrink-0 text-sm font-bold text-slate-500 dark:text-slate-400">{c.id}</span>
                        <span className="flex-1">{c.title}</span>
                        <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{c.minutes} דק׳</span>
                      </a>
                    </li>
                  ))}
              </ol>
            </Card>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          בכל פרק: שיעורים קצרים עם דוגמאות, תרגול, מבחן וכרטיסיות. בסוף הקורס מבחן גמר על בניין שלא פגשתם.
        </p>
      </section>

      <CourseProgressConsent />

      <p className="text-sm text-slate-600 dark:text-slate-400">
        הקורס מבוסס על מקורות ציבוריים ואינו מצטט את נוסח ת״י 1525, שנמכר במכון התקנים. הוא אינו הסמכה ואינו ייעוץ מקצועי או משפטי. לפני החלטה
        מחייבת בודקים את הנוסח הרשמי העדכני.
      </p>
    </div>
  );
}
