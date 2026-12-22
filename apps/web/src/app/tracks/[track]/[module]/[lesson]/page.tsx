import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { can } from "@electricademy/auth";
import { FINAL_PROJECT_TRACK, getLesson, getModule, lessonPath, requiredFeature } from "@electricademy/content";
import { getDb, lessonProgress } from "@electricademy/db";
import { buttonClass } from "@electricademy/ui";
import { Mdx } from "@/components/Mdx";
import { Paywall } from "@/components/Paywall";
import { ProductBanner } from "@/components/ProductBanner";
import { LessonCompleteButton } from "@/components/forms";
import { getCurrentAccess, getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

type Params = Promise<{ track: string; module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await params;
  const lesson = getLesson(p.track, p.module, p.lesson);
  return { title: lesson?.frontmatter.title, description: lesson?.frontmatter.summary };
}

export default async function LessonPage({ params }: { params: Params }) {
  const p = await params;
  const found = getModule(p.track, p.module);
  const ref = found?.module.lessons.find((l) => l.slug === p.lesson);
  if (!found || !ref) notFound();
  const { track, module } = found;

  const [user, access] = await Promise.all([getSessionUser(), getCurrentAccess()]);
  const feature = requiredFeature(track, module);
  const allowed = can(access, feature);
  const lesson = getLesson(track.slug, module.slug, ref.slug);
  const path = lessonPath(track.slug, module.slug, ref.slug);

  const idx = module.lessons.findIndex((l) => l.slug === ref.slug);
  const next = module.lessons[idx + 1];
  // In the project course the units follow one another, so the last lesson of a unit leads to the next unit.
  const isCourse = track.slug === FINAL_PROJECT_TRACK;
  const nextModule = isCourse && !next ? track.modules[track.modules.findIndex((m) => m.slug === module.slug) + 1] : undefined;

  let completed = false;
  if (user) {
    const [row] = await getDb()
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonPath, path)))
      .limit(1);
    completed = Boolean(row);
  }

  return (
    <article className="mx-auto max-w-3xl">
      {isCourse ? (
        <nav aria-label="מיקום בקורס" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-slate-900 px-3 py-1 text-sm text-white dark:bg-slate-800">
          <Link href={`/tracks/${track.slug}`} className="inline-flex min-h-11 items-center font-bold text-spark-300">
            {module.label ? `יחידה ${module.label}` : track.title}
          </Link>
          <span className="min-w-0 flex-1 truncate">{module.title}</span>
          <span className="font-mono" aria-label={`שיעור ${idx + 1} מתוך ${module.lessons.length}`}>
            <bdi dir="ltr">
              {idx + 1}/{module.lessons.length}
            </bdi>
          </span>
          <Link href="/my-project" className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold ring-1 ring-white/40 hover:bg-white/10">
            תיק הפרויקט
          </Link>
        </nav>
      ) : (
        <nav aria-label="פירורי לחם" className="text-sm text-slate-500 dark:text-slate-400">
          <Link href={`/tracks/${track.slug}`} className="text-brand-700 dark:text-brand-300">
            {track.title}
          </Link>{" "}
          / {module.title}
        </nav>
      )}
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{lesson?.frontmatter.title ?? ref.title}</h1>
      {lesson && (
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          {lesson.frontmatter.summary} · {lesson.frontmatter.minutes} דק׳ קריאה
        </p>
      )}

      <div className="mt-8">
        {!allowed ? (
          feature === "final_project.preview" ? (
            <Paywall
              loggedIn={false}
              title="היחידה פתוחה לכל מי שנרשם"
              message="התחברו או הירשמו בחינם, והיחידה נפתחת. תיק הפרויקט שלך נשמר בחשבון."
              pricing={false}
            />
          ) : feature === "final_project" ? (
            <Paywall
              loggedIn={Boolean(user)}
              title="היחידה הזאת היא חלק מהקורס בתשלום"
              message="הקורס נפתח ברכישה נפרדת, או במנוי Pro. שתי היחידות הראשונות פתוחות לכל מי שנרשם."
            />
          ) : (
            <Paywall loggedIn={Boolean(user)} />
          )
        ) : !lesson ? (
          <p className="rounded-xl bg-slate-100 p-6 text-center dark:bg-slate-900">השיעור בהכנה. בקרוב!</p>
        ) : (
          <>
            <Mdx source={lesson.body} />
            <ProductBanner slugs={lesson.frontmatter.promote ?? []} />
          </>
        )}
      </div>

      {allowed && lesson && (
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
          {user ? (
            <LessonCompleteButton lessonPath={path} completed={completed} />
          ) : (
            <Link href={`/login?callbackUrl=/tracks/${path}`} className={buttonClass("secondary")}>
              התחברו כדי לשמור התקדמות
            </Link>
          )}
          <div className="flex gap-2">
            <Link href={`/community/new?lesson=${encodeURIComponent(path)}`} className={buttonClass("ghost")}>
              💬 שאלה על השיעור
            </Link>
            {next && (
              <Link href={`/tracks/${track.slug}/${module.slug}/${next.slug}`} className={buttonClass("primary")}>
                הבא: {next.title} ←
              </Link>
            )}
            {nextModule?.lessons[0] && (
              <Link href={`/tracks/${track.slug}/${nextModule.slug}/${nextModule.lessons[0].slug}`} className={buttonClass("primary")}>
                הבא: {nextModule.label ? `יחידה ${nextModule.label}` : nextModule.title} ←
              </Link>
            )}
          </div>
        </footer>
      )}
    </article>
  );
}
