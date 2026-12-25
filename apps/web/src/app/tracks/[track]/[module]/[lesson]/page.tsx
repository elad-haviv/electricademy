import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq, inArray } from "drizzle-orm";
import { can } from "@electricademy/auth";
import { FINAL_PROJECT_TRACK, isLessonPublic, lessonPath, requiredFeature, type LessonRef } from "@electricademy/content";
import { getDb, lessonProgress } from "@electricademy/db";
import { buttonClass } from "@electricademy/ui";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Mdx } from "@/components/Mdx";
import { BodyEditorPage } from "@/components/manage/BodyEditorPage";
import { PageTools } from "@/components/manage/PageTools";
import { Paywall } from "@/components/Paywall";
import { ProductBanner } from "@/components/ProductBanner";
import { CompleteAndNextButton, LessonCompleteButton } from "@/components/forms";
import { CourseTrackLesson, courseLessonTitle } from "@/components/courses/CourseTrackLesson";
import { CourseShell, type ShellPlace } from "@/components/final-project/CourseShell";
import { ProjectProvider } from "@/components/final-project/ProjectContext";
import { LessonLead, UnitIntro } from "@/components/final-project/UnitIntro";
import { unitSheets } from "@/lib/sheetDefs";
import { readProjectFile } from "@/lib/projectFileStore";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { getLesson, getModule, getTrack } from "@/lib/edits/catalog";
import { canView, seesHidden } from "@/lib/visibility";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

/** The editor of each course unit: its MDX component, its place on the page, and the lesson that leads to it. */
const UNIT_EDITORS: Record<string, { component: string; anchor: string; lesson: string; label: string }> = {
  loads: { component: "<ProjectLoadTable", anchor: "#load-table", lesson: "own-project", label: "לעריכה בטבלה" },
  "circuit-card": { component: "<ProjectCircuitCard", anchor: "#circuit-card", lesson: "hard-case-voltage-drop", label: "לכרטיס המעגל" },
};
/** Every other unit is filled in through its worksheets, in the lesson about the learner's own project. */
function unitEditor(unit: string) {
  const [sheet] = unitSheets(unit);
  return UNIT_EDITORS[unit] ?? (sheet ? { component: "<ProjectSheet", anchor: `#sheet-${sheet.id}`, lesson: "own-project", label: "לגיליון" } : undefined);
}

type Params = Promise<{ track: string; module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await params;
  const made = await getTrack(p.track);
  if (made?.course) return (await canView(made)) ? { title: courseLessonTitle(made, p.module, p.lesson) ?? undefined, description: made.description } : {};
  const found = await getModule(p.track, p.module);
  const ref = found?.module.lessons.find((l) => l.slug === p.lesson);
  if (!found || !ref || !(isLessonPublic(found.track, found.module, ref) || (await seesHidden()))) return {};
  const lesson = await getLesson(p.track, p.module, p.lesson);
  return { title: lesson?.frontmatter.title, description: lesson?.frontmatter.summary };
}

export default async function LessonPage({ params, searchParams }: { params: Params; searchParams: Promise<{ screen?: string | string[]; edit?: string }> }) {
  const p = await params;
  const made = await getTrack(p.track);
  if (made?.course) {
    const screen = Number((await searchParams).screen);
    return <CourseTrackLesson track={made} place={{ module: p.module, lesson: p.lesson, screen: Number.isInteger(screen) && screen > 0 && screen < 100 ? screen : undefined }} />;
  }
  const found = await getModule(p.track, p.module);
  const ref = found?.module.lessons.find((l) => l.slug === p.lesson);
  if (!found || !ref || !(await canView(found.track))) notFound();
  const { track, module } = found;

  const [user, access, admin] = await Promise.all([getSessionUser(), getCurrentAccess(), seesHidden()]);
  const feature = requiredFeature(track, module);
  const allowed = can(access, feature);
  // To visitors a lesson that is held back is one that is not written yet.
  const readLesson = async (l: LessonRef) => (admin || isLessonPublic(track, module, l) ? getLesson(track.slug, module.slug, l.slug) : null);
  const lesson = await readLesson(ref);
  const path = lessonPath(track.slug, module.slug, ref.slug);

  const idx = module.lessons.findIndex((l) => l.slug === ref.slug);
  const next = module.lessons[idx + 1];
  // In the project course the units follow one another, so the last lesson of a unit leads to the next unit.
  const isCourse = track.slug === FINAL_PROJECT_TRACK;
  const nextModule = isCourse && !next ? track.modules[track.modules.findIndex((m) => m.slug === module.slug) + 1] : undefined;

  // The course's unit introduction marks every finished lesson; elsewhere only this one matters.
  const paths = isCourse ? module.lessons.map((l) => lessonPath(track.slug, module.slug, l.slug)) : [path];
  const finished = new Set(
    user
      ? (
          await getDb()
            .select({ lessonPath: lessonProgress.lessonPath })
            .from(lessonProgress)
            .where(and(eq(lessonProgress.userId, user.id), inArray(lessonProgress.lessonPath, paths)))
        ).map((r) => r.lessonPath)
      : [],
  );
  const completed = finished.has(path);
  // the visual editor, in place of the text
  const editor = Boolean(lesson && allowed && (await searchParams).edit === "1" && (await seesHidden()));

  const inCourse = isCourse && user && allowed && lesson;
  const lessons = inCourse
    ? await Promise.all(module.lessons.map(async (l) => ({
        slug: l.slug,
        title: l.title,
        href: `/tracks/${lessonPath(track.slug, module.slug, l.slug)}`,
        minutes: (await readLesson(l))?.frontmatter.minutes ?? null,
        done: finished.has(lessonPath(track.slug, module.slug, l.slug)),
        here: l.slug === ref.slug,
      })))
    : [];
  // While a unit is being written its introduction opens the first lesson that exists.
  const opensUnit = lessons.find((l) => l.minutes !== null)?.here;

  const onward = next
    ? { href: `/tracks/${track.slug}/${module.slug}/${next.slug}`, title: next.title, unit: false }
    : nextModule?.lessons[0]
      ? { href: `/tracks/${track.slug}/${nextModule.slug}/${nextModule.lessons[0].slug}`, title: nextModule.label ? `יחידה ${nextModule.label}, ${nextModule.title}` : nextModule.title, unit: true }
      : null;

  const content = (
    <>
      {inCourse ? null : isCourse ? (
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
        </nav>
      ) : (
        <nav aria-label="פירורי לחם" className="text-sm text-slate-500 dark:text-slate-400">
          <Link href={`/tracks/${track.slug}`} className="text-brand-700 dark:text-brand-300">
            {track.title}
          </Link>{" "}
          / {module.title}
        </nav>
      )}
      {admin && !isLessonPublic(track, module, ref) && (
        <div className="mt-3">
          <HiddenBadge item={{ public: false }} />
        </div>
      )}
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{lesson?.frontmatter.title ?? ref.title}</h1>
      <PageTools kind="lesson" id={path} title={ref.title} editor={editor} />
      {lesson && (
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          {lesson.frontmatter.summary} · {lesson.frontmatter.minutes} דק׳{isCourse ? "" : " קריאה"}
        </p>
      )}

      {inCourse && (opensUnit ? <UnitIntro unit={module.slug} lessons={lessons} /> : <LessonLead unit={module.slug} lesson={ref.slug} />)}

      <div className="mt-8">
        {!allowed ? (
          feature === "final_project.preview" ? (
            <Paywall
              loggedIn={false}
              callbackUrl={`/tracks/${track.slug}/${module.slug}/${ref.slug}`}
              title="היחידה פתוחה לכל מי שנרשם"
              message="התחברו או הירשמו בחינם, והיחידה נפתחת. תיק הפרויקט שלך נשמר בחשבון."
              pricing={false}
            />
          ) : feature === "final_project" ? (
            <Paywall
              loggedIn={Boolean(user)}
              callbackUrl={`/tracks/${track.slug}/${module.slug}/${ref.slug}`}
              title="היחידה הזאת היא חלק מהקורס בתשלום"
              message="הקורס כלול במנוי Pro. יחידה 1, טבלת העומסים, פתוחה לכל מי שנרשם."
            />
          ) : (
            <Paywall loggedIn={Boolean(user)} />
          )
        ) : !lesson ? (
          <p className="rounded-xl bg-slate-100 p-6 text-center dark:bg-slate-900">השיעור בהכנה. בקרוב!</p>
        ) : (
          <>
            {editor ? <BodyEditorPage kind="lesson" id={path} /> : <Mdx source={lesson.body} />}
            <ProductBanner slugs={lesson.frontmatter.promote ?? []} />
          </>
        )}
      </div>

      {inCourse && (
        <CourseFooter path={path} completed={completed} next={onward} />
      )}
      {allowed && lesson && !inCourse && (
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
    </>
  );
  if (!inCourse) return <article className="mx-auto max-w-3xl">{content}</article>;

  const sheet = unitEditor(module.slug);
  const onPage = sheet ? lesson.body.includes(sheet.component) : false;
  const place: ShellPlace = {
    trackHref: `/tracks/${track.slug}`,
    unit: module.slug,
    unitLabel: module.label ? `יחידה ${module.label}` : track.title,
    unitTitle: module.title,
    lesson: idx + 1,
    lessons: module.lessons.length,
    editor: sheet ? { onPage, href: onPage ? sheet.anchor : `/tracks/${lessonPath(track.slug, module.slug, sheet.lesson)}`, label: sheet.label } : null,
  };
  return (
    <ProjectProvider user={user.id} initial={await readProjectFile(user.id)}>
      <CourseShell place={place}>{content}</CourseShell>
    </ProjectProvider>
  );
}

/** The end of a course lesson: one main button that finishes it and goes on, and the quieter ways out. */
function CourseFooter({ path, completed, next }: { path: string; completed: boolean; next: { href: string; title: string; unit: boolean } | null }) {
  const quiet = "inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline dark:text-brand-300";
  return (
    <footer className="mt-12 space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
      {next && (
        <p>
          <strong>{next.unit ? "היחידה הבאה:" : "השיעור הבא:"}</strong> {next.title}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {next && !completed ? (
          <CompleteAndNextButton lessonPath={path} href={next.href} label={next.unit ? "סיימתי, ליחידה הבאה" : "סיימתי, לשיעור הבא"} />
        ) : next ? (
          <Link href={next.href} className={buttonClass("primary", "min-h-12 text-base")}>
            {next.unit ? "ליחידה הבאה" : "לשיעור הבא"} ←
          </Link>
        ) : null}
        {(completed || !next) && <LessonCompleteButton lessonPath={path} completed={completed} />}
        {next && !completed && (
          <Link href={next.href} className={quiet}>
            הבא, בלי לסמן שסיימתי
          </Link>
        )}
        <Link href={`/community/new?lesson=${encodeURIComponent(path)}`} className={quiet}>
          שאלה על השיעור
        </Link>
      </div>
    </footer>
  );
}
