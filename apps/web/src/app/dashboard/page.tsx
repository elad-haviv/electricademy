import { Night } from "@/components/Night";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { EXAM_LEVELS, isExamLevel } from "@electricademy/content/license-exam";
import { getDb, users } from "@electricademy/db";
import { buttonClass, cn } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { When } from "@/components/community/When";
import { ProfileHero } from "@/components/dashboard/ProfileHero";
import { ContinueCard, StudyRows, Suggestions } from "@/components/dashboard/Studies";
import { XpInfo } from "@/components/dashboard/XpInfo";
import { HiddenBadge } from "@/components/HiddenBadge";
import { signOutAction } from "@/lib/actions";
import { repliesText } from "@/lib/community/labels";
import { getReader, listThreads } from "@/lib/community/store";
import { getCurrentAccess, getSessionUser, getViewMode } from "@/lib/session";
import { getExams, getLabs, getStudies, type Study } from "@/lib/studyStore";
import { countXp } from "@/lib/xpStore";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "האזור שלי" };

const more = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-300";

/** Only what the learner started is here: no list of what they have not, no zeros and no empty boxes. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");
  const [{ checkout }, access, view, reader, [row]] = await Promise.all([
    searchParams,
    getCurrentAccess(),
    getViewMode(),
    getReader(),
    getDb().select({ xp: users.xp, bio: users.bio, createdAt: users.createdAt }).from(users).where(eq(users.id, user.id)),
  ]);
  const [{ studies, suggestions, lessonsDone, lessonsThisWeek }, { labs, modulesDone }, exams, threads, given] = await Promise.all([
    getStudies(user.id, access),
    getLabs(user.id),
    getExams(user.id),
    listThreads({ author: user.id, limit: 3 }),
    countXp(user.id),
  ]);

  // a finished track may still have extensions to offer, and those are not what the learner is in the middle of
  const current = studies.find((s): s is Study & { next: NonNullable<Study["next"]> } => s.next !== null && !s.finished);
  const others = studies.filter((s) => s !== current);
  const facts = [
    lessonsDone > 0 && (lessonsDone === 1 ? "השלמתם שיעור אחד" : `השלמתם ${lessonsDone} שיעורים`),
    lessonsThisWeek > 0 && lessonsThisWeek < lessonsDone && (lessonsThisWeek === 1 ? "אחד מהם בשבוע האחרון" : `${lessonsThisWeek} מהם בשבוע האחרון`),
  ].filter((f) => typeof f === "string");

  const activity = [
    labs.length > 0 && (
      <Block key="labs" title="המעבדות שלי" href="/simulators" all="לכל הסימולטורים">
        {labs.slice(0, 4).map((l) => (
          <Item key={l.slug} href={`/simulators/${l.slug}`} title={l.name} badge={<HiddenBadge item={l} />} date={l.lastAt}>
            {l.completed > 0 ? (l.completed === 1 ? "השלמתם מודול אחד" : `השלמתם ${l.completed} מודולים`) : l.underway !== null && `${l.underway}% מהמודול`}
          </Item>
        ))}
      </Block>
    ),
    exams.length > 0 && (
      <Block key="exams" title="בחינות הרישוי שלי" href="/license-exam" all="לתרגול ולבחינה חדשה">
        {exams.map((e) => (
          <Item key={e.id} title={isExamLevel(e.level) ? EXAM_LEVELS[e.level].title : "בחינת רישוי"} date={e.at}>
            ציון {Math.round((e.score / e.total) * 100)} · {e.score} נכונות מתוך {e.total}
          </Item>
        ))}
      </Block>
    ),
    threads.rows.length > 0 && (
      <Block key="threads" title="הדיונים שפתחתי" href="/community" all="לקהילה">
        {threads.rows.map((t) => (
          <Item key={t.id} href={`/community/${t.id}`} title={<span dir="auto">{t.title}</span>} date={t.activityAt}>
            {t.solved ? "נפתר" : t.replies > 0 ? repliesText(t.replies) : "עוד אין תגובות"}
          </Item>
        ))}
      </Block>
    ),
  ].filter(Boolean);
  // beside the other studies, or a row of their own when there are none
  const beside = others.length > 0 && activity.length > 0;

  return (
    <div className="space-y-10 lg:space-y-12">
      <Night />
      {checkout === "success" && <p className="rounded-xl bg-emerald-50 p-4 text-emerald-800">התשלום התקבל, תודה!</p>}
      <ProfileHero
        me={{
          id: user.id,
          name: reader?.chosen ?? user.name,
          email: user.email,
          named: Boolean(reader?.chosen),
          manager: reader?.manager ?? false,
          picture: reader?.picture ?? null,
          bio: row?.bio ?? null,
          joinedAt: row?.createdAt ?? new Date(),
        }}
        editable={reader !== null}
        pro={access.plan === "pro"}
        facts={facts}
      >
        <XpInfo xp={row?.xp ?? 0} lessons={lessonsDone} modules={modulesDone} given={given} />
      </ProfileHero>

      {current && (
        <Section title="ממשיכים מכאן">
          <ContinueCard study={current} />
        </Section>
      )}

      {!current && suggestions.length > 0 && (
        <Section title={studies.length > 0 ? "מה ללמוד עכשיו" : "מאיפה מתחילים?"} intro={studies.length > 0 ? undefined : "בוחרים מסלול, וההתקדמות תופיע כאן."} action={<AllTracks />}>
          <Suggestions items={suggestions.slice(0, 3)} />
        </Section>
      )}

      {(others.length > 0 || activity.length > 0) && (
        <div className={cn("grid gap-10", beside ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-12" : activity.length > 0 && "lg:grid-cols-2")}>
          {others.length > 0 && (
            <Section title={current ? "עוד דברים שהתחלתם" : "מה שלמדתם"} action={current && <AllTracks />}>
              <StudyRows studies={others} />
            </Section>
          )}
          {beside ? <div className="space-y-10">{activity}</div> : activity}
        </div>
      )}
      {current && others.length === 0 && (
        <p>
          <AllTracks />
        </p>
      )}

      <section aria-label="החשבון שלי" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200 pt-5 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
        {user.email && <span dir="ltr" className="wrap-anywhere">{user.email}</span>}
        {access.plan === "pro" ? <span>מנוי Pro</span> : <span className="flex items-center gap-2">חשבון חינמי <Link href="/pricing" className={more}>למחירי Pro</Link></span>}
        {!view && (
          <form action={signOutAction} className="ms-auto">
            <button className={buttonClass("ghost", "min-h-11")}>יציאה מהחשבון</button>
          </form>
        )}
      </section>
    </div>
  );
}

function AllTracks() {
  return (
    <Link href="/tracks" className={more}>
      לכל מסלולי הלימוד
      <ChevronLeft className="size-4" aria-hidden />
    </Link>
  );
}

function Section({ title, intro, action, children }: { title: string; intro?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-xl font-extrabold tracking-tight lg:text-2xl">{title}</h2>
        {action}
        {intro && <p className="w-full text-slate-600 dark:text-slate-300">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function Block({ title, href, all, children }: { title: string; href: string; all: string; children: ReactNode }) {
  return (
    <Section
      title={title}
      action={
        <Link href={href} className={more}>
          {all}
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      }
    >
      <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>{children}</ul>
    </Section>
  );
}

function Item({ href, title, badge, date, children }: { href?: string; title: ReactNode; badge?: ReactNode; date: Date; children: ReactNode }) {
  return (
    <li className={cn("relative px-4 py-3.5 lg:px-5", href && "hover:bg-slate-50 has-[a:focus-visible]:bg-slate-50 dark:hover:bg-slate-800/50 dark:has-[a:focus-visible]:bg-slate-800/50")}>
      <h3 className="flex flex-wrap items-center gap-2 font-bold">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0">
            {title}
          </Link>
        ) : (
          title
        )}
        {badge}
      </h3>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm text-slate-600 dark:text-slate-400">
        <span>{children || "נכנסתם"}</span>
        <When date={date} />
      </p>
    </li>
  );
}
