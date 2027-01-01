import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq, inArray } from "drizzle-orm";
import { CirclePlay } from "lucide-react";
import { can } from "@electricademy/auth";
import { FINAL_PROJECT_TRACK, hasLesson, isLessonPublic, lessonNeighbours, lessonPath, requiredFeature, type LessonPlace, type LessonRef } from "@electricademy/content";
import { getDb, lessonProgress } from "@electricademy/db";
import { buttonClass } from "@electricademy/ui";
import { LessonQuestions } from "@/components/community/LessonQuestions";
import { ReportMistake } from "@/components/feedback/ReportMistake";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Mdx, mdxHeadings } from "@/components/Mdx";
import { BodyEditorPage } from "@/components/manage/BodyEditorPage";
import { EditText } from "@/components/manage/EditText";
import { PageTools } from "@/components/manage/PageTools";
import { Contents } from "@/components/reading/Contents";
import { LessonOutline } from "@/components/reading/LessonOutline";
import { LessonPlayer } from "@/components/reading/LessonPlayer";
import { Paywall } from "@/components/Paywall";
import { ProductBanner } from "@/components/ProductBanner";
import { CompleteAndNextButton, LessonCompleteButton } from "@/components/forms";
import { CourseTrackLesson, courseLessonTitle } from "@/components/courses/CourseTrackLesson";
import { CourseShell, type ShellPlace } from "@/components/final-project/CourseShell";
import { ProjectProvider } from "@/components/final-project/ProjectContext";
import { LessonLead, UnitIntro } from "@/components/final-project/UnitIntro";
import { MIN_HEADINGS } from "@/lib/headings";
import { unitSheets } from "@/lib/sheetDefs";
import { readProjectFile } from "@/lib/projectFileStore";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { getLesson, getModule, getTrack } from "@/lib/edits/catalog";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import { clock } from "@/lib/videoFiles";
import { getUnitVideos } from "@/lib/videos";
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
  const isCourse = track.slug === FINAL_PROJECT_TRACK;

  // The unit introduction and the list beside the text mark every finished lesson.
  const paths = track.modules.flatMap((m) => m.lessons.map((l) => lessonPath(track.slug, m.slug, l.slug)));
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

  const { previous, next, moreToCome } = lessonNeighbours(track, module.slug, ref.slug, admin);
  const linkTo = (to?: LessonPlace): LessonLink | null =>
    to
      ? {
          href: `/tracks/${lessonPath(track.slug, to.module.slug, to.lesson.slug)}`,
          title: to.lesson.title,
          // set only when the lesson opens another module
          module: to.module.slug === module.slug ? undefined : isCourse && to.module.label ? `יחידה ${to.module.label}, ${to.module.title}` : to.module.title,
        }
      : null;

  const title = lesson?.frontmatter.title ?? ref.title;
  const titleText = editor ? title : <EditText kind="lesson" id={path} field="title">{title}</EditText>;
  const video = lesson && allowed && !editor && (await getUnitVideos(track, module))?.videos.find((v) => v.lesson === ref.slug);
  const summary = lesson && (
    <p>
      {editor ? lesson.frontmatter.summary : <EditText kind="lesson" id={path} field="summary">{lesson.frontmatter.summary}</EditText>} · {lesson.frontmatter.minutes} דק׳{isCourse ? "" : " קריאה"}
    </p>
  );
  const hidden = admin && !isLessonPublic(track, module, ref) && <HiddenBadge item={{ public: false }} />;
  const body = (
    <>
      <div>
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
            {video && (
              <Link href={`/tracks/${track.slug}/${module.slug}/video?lesson=${ref.slug}`} className={buttonClass("secondary", "mb-6 min-h-11")}>
                <CirclePlay aria-hidden className="size-5" /> צפייה בשיעור בווידאו, {clock(video.duration)} דק׳
              </Link>
            )}
            {editor ? <BodyEditorPage kind="lesson" id={path} /> : <Mdx source={lesson.body} />}
            <ProductBanner slugs={lesson.frontmatter.promote ?? []} />
          </>
        )}
      </div>

      {allowed && lesson && !editor && <ReportMistake about={`lesson:${path}`} />}
    </>
  );
  const questions = allowed && !editor && <LessonQuestions path={path} />;
  const footer = allowed && !editor && (
    <LessonFooter
      path={path}
      written={Boolean(lesson)}
      loggedIn={Boolean(user)}
      completed={completed}
      previous={linkTo(previous)}
      next={linkTo(next)}
      moreToCome={moreToCome}
      trackHref={`/tracks/${track.slug}`}
      moduleWord={isCourse ? "יחידה" : "מודול"}
    />
  );
  if (!inCourse) {
    const headings = lesson && allowed && !editor ? await mdxHeadings(lesson.body) : [];
    // the visual editor has its own bar, and nothing beside it is edited meanwhile
    const manage = admin && !editor ? { kind: "lesson" as const, id: path, revision: (await readEdit(editKey("lesson", path, "body")))?.revision ?? 0 } : null;
    const sections = headings.length >= (manage ? 1 : MIN_HEADINGS) ? <Contents title="בשיעור הזה" headings={headings} manage={manage} /> : undefined;
    const open = (m: typeof module, l: (typeof module.lessons)[number]) => (admin || isLessonPublic(track, m, l)) && hasLesson(track.slug, m.slug, l.slug);
    // only what can be read is counted, so that the next of "1" is "2"
    const written = module.lessons.filter((l) => open(module, l)).map((l) => l.slug);
    const place = written.includes(ref.slug) ? `שיעור ${written.indexOf(ref.slug) + 1} מתוך ${written.length}${written.length < module.lessons.length ? " מוכנים" : ""}` : null;
    return (
      <LessonPlayer
        back={{ href: `/tracks/${track.slug}`, title: track.title }}
        place={place}
        image={track.image}
        previous={linkTo(previous)}
        next={linkTo(next)}
        outline={
          <>
            {/* between the owner's tools of the lessons there is no room for those of the sections */}
            {manage && sections && <div className="mb-8">{sections}</div>}
            <LessonOutline
              track={{ href: `/tracks/${track.slug}`, title: track.title }}
              module={module.slug}
              current={ref.slug}
              sections={manage ? undefined : sections}
              manage={manage && `${track.slug}/${module.slug}`}
              modules={track.modules.map((m) => ({
                slug: m.slug,
                title: m.title,
                lessons: m.lessons.map((l) => ({
                  slug: l.slug,
                  title: l.title,
                  href: `/tracks/${lessonPath(track.slug, m.slug, l.slug)}`,
                  ready: open(m, l),
                  done: finished.has(lessonPath(track.slug, m.slug, l.slug)),
                  public: l.public !== false,
                })),
              }))}
            />
          </>
        }
        meta={
          <div className="mb-2 flex flex-wrap items-center gap-2 font-semibold text-brand-200">
            {module.title}
            {hidden}
          </div>
        }
        title={titleText}
        summary={summary}
        tools={<PageTools kind="lesson" id={path} title={ref.title} editor={editor} readable={Boolean(lesson && allowed)} corner />}
        end={footer}
        after={questions}
      >
        {body}
      </LessonPlayer>
    );
  }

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
      <CourseShell place={place}>
        {hidden && <div className="mt-3">{hidden}</div>}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{titleText}</h1>
        <PageTools kind="lesson" id={path} title={ref.title} editor={editor} />
        <div className="mt-2 text-slate-600 dark:text-slate-400">{summary}</div>
        {opensUnit ? <UnitIntro unit={module.slug} lessons={lessons} /> : <LessonLead unit={module.slug} lesson={ref.slug} />}
        <div className="mt-8">
          {body}
          <div className="mt-12 empty:hidden">{questions}</div>
          <div className="mt-12 border-t border-slate-200 pt-6 dark:border-slate-800">{footer}</div>
        </div>
      </CourseShell>
    </ProjectProvider>
  );
}

interface LessonLink {
  href: string;
  title: string;
  module?: string;
}

/** The end of a lesson: one main button that finishes it and goes on, and the quieter ways out. */
function LessonFooter({
  path,
  written,
  loggedIn,
  completed,
  previous,
  next,
  moreToCome,
  trackHref,
  moduleWord,
}: {
  path: string;
  written: boolean;
  loggedIn: boolean;
  completed: boolean;
  previous: LessonLink | null;
  next: LessonLink | null;
  moreToCome: boolean;
  trackHref: string;
  moduleWord: "יחידה" | "מודול";
}) {
  const quiet = "inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline dark:text-brand-300";
  const canMark = written && loggedIn;
  const onward = !next?.module ? "לשיעור הבא" : moduleWord === "יחידה" ? "ליחידה הבאה" : "למודול הבא";
  return (
    <footer className="space-y-4">
      {next ? (
        <p className="text-xl">
          <strong>{!next.module ? "השיעור הבא:" : moduleWord === "יחידה" ? "היחידה הבאה:" : "המודול הבא:"}</strong> {next.module ?? next.title}
        </p>
      ) : (
        <p>{moreToCome ? "השיעורים הבאים במסלול עוד בהכנה." : "זה השיעור האחרון במסלול."}</p>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {next && canMark && !completed ? (
          <CompleteAndNextButton lessonPath={path} href={next.href} label={`סיימתי, ${onward}`} />
        ) : next ? (
          <Link href={next.href} className={buttonClass("spark", "min-h-13 px-6 text-base!")}>
            {onward} ←
          </Link>
        ) : null}
        {canMark && (completed || !next) && <LessonCompleteButton lessonPath={path} completed={completed} />}
        {!next && (
          <Link href={trackHref} className={buttonClass(completed || !canMark ? "primary" : "secondary")}>
            לעמוד המסלול
          </Link>
        )}
        {next && canMark && !completed && (
          <Link href={next.href} className={quiet}>
            הבא, בלי לסמן שסיימתי
          </Link>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5">
        {previous && (
          <Link href={previous.href} title={previous.title} className={quiet}>
            → לשיעור הקודם
          </Link>
        )}
        {written && !loggedIn && (
          <Link href={`/login?callbackUrl=/tracks/${path}`} className={quiet}>
            התחברו כדי לשמור התקדמות
          </Link>
        )}
        <Link href={`/community/new?lesson=${encodeURIComponent(path)}`} className={quiet}>
          שאלה על השיעור
        </Link>
      </div>
    </footer>
  );
}
