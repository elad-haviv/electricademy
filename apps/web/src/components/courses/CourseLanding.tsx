import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { CourseProgressConsent } from "@/components/courses/CourseProgressConsent";
import { HiddenBadge } from "@/components/HiddenBadge";
import { EditText } from "@/components/manage/EditText";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { PageBanner } from "@/components/PageBanner";
import { Paywall } from "@/components/Paywall";
import type { Course } from "@/lib/courses";
import { getCourseAccess } from "@/lib/courses/access";
import { summarize } from "@/lib/courses/progress";
import { loadProgress } from "@/lib/courses/progressStore";

/**
 * The landing page of a self-contained course: what is in it, and the signed-in subscriber's own progress.
 * examNote says what the final exam is about; children is the closing note on sources and limits.
 */
export async function CourseLanding({ course, examNote, children }: { course: Course; examNote: string; children: ReactNode }) {
  const facts = [
    [String(course.chapters.length), "פרקים"],
    [`כ־${course.hours}`, "שעות לימוד"],
    [String(course.practices), "תרגולים אינטראקטיביים"],
    [String(course.cards), "כרטיסיות לחזרה"],
  ] as const;
  const access = await getCourseAccess(course);
  if (access.status === "hidden") notFound();
  // null = the course is closed to this visitor
  const progress = access.status === "ok" ? summarize(await loadProgress(access.user.id, course.slug), course) : null;
  const status = new Map(progress?.chapters.map((c) => [c.id, c]));

  return (
    <div className="space-y-8">
      <PageBanner
        title={<EditText kind="course" id={course.slug} field="title">{course.title}</EditText>}
        subtitle={<EditText kind="course" id={course.slug} field="description">{course.description}</EditText>}
        image={course.image}
        imageOf={{ kind: "course", id: course.slug }}
        eyebrow={
          <div className="flex flex-wrap gap-2">
            <Tags kind="course" id={course.slug} title={course.title} tier="pro" />
            <HiddenBadge item={course} />
            <ItemTools kind="course" id={course.slug} title={course.title} onImage />
          </div>
        }
      >
        {progress && (
          <div className="mt-3 flex flex-wrap gap-3">
            {/* The course is an app of its own outside the Next.js router, so these are plain links. */}
            <a href={`${course.appHref}${progress.resume?.hash ?? ""}`} className={buttonClass("spark", "px-6 py-3 text-base")}>
              {progress.resume ? `להמשיך בפרק ${progress.resume.chapter}` : progress.started ? "כניסה לקורס" : "להתחיל ללמוד"}
            </a>
            {progress.started ? (
              <a href={course.appHref} className={buttonClass("secondary", "px-6 py-3 text-base")}>
                לעמוד הבית של הקורס
              </a>
            ) : (
              <a href={`${course.appHref}#/diagnostic`} className={buttonClass("secondary", "px-6 py-3 text-base")}>
                מבחן אבחון קצר
              </a>
            )}
          </div>
        )}
      </PageBanner>

      {!progress && <Paywall title="הקורס פתוח למנויי Pro" loggedIn={access.status !== "anonymous"} />}

      {progress?.started && (
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">ההתקדמות שלך</h2>
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {progress.completed} מתוך {progress.chapters.length} פרקים הושלמו
              {progress.finalBest !== null && ` · מבחן גמר ${progress.finalBest}%`}
            </span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`התקדמות בקורס ${course.title}`}
          >
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {progress.finished
              ? "סיימת את הקורס ועברת את מבחן הגמר. הכרטיסיות ממשיכות לחזור לפי הצורך."
              : `${progress.percent}% מהקורס. ההתקדמות נשמרת בחשבון שלך, ואפשר להמשיך מכל מכשיר.`}
          </p>
        </Card>
      )}

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {facts.map(([value, label]) => (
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
                  .map((c) => {
                    const st = status.get(c.id);
                    const row = (
                      <>
                        <span className="w-6 shrink-0 text-sm font-bold text-slate-500 dark:text-slate-400">{c.id}</span>
                        <span className="flex-1">{c.title}</span>
                        {st?.complete ? (
                          <Badge tone="success">הושלם</Badge>
                        ) : (
                          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                            {st?.started ? `${st.done} מתוך ${st.segments} מקטעים` : `${c.minutes} דק׳`}
                          </span>
                        )}
                      </>
                    );
                    return (
                      <li key={c.id}>
                        {progress ? (
                          <a href={`${course.appHref}#/ch/${c.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:underline">
                            {row}
                          </a>
                        ) : (
                          <div className="flex min-h-11 items-center gap-3 py-2">{row}</div>
                        )}
                      </li>
                    );
                  })}
              </ol>
            </Card>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          בכל פרק: שיעורים קצרים עם דוגמאות, תרגול, מבחן וכרטיסיות. {examNote}
        </p>
      </section>

      {progress && <CourseProgressConsent photos={course.slug === "building-maintenance"} />}

      <p className="text-sm text-slate-600 dark:text-slate-400">
        {children}
      </p>
    </div>
  );
}
