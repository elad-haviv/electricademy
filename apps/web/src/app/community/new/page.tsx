import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { cn } from "@electricademy/ui";
import { sheet, withAside } from "@/components/community/styles";
import { SuspendedNote } from "@/components/community/SuspendedNote";
import { NewThreadForm } from "@/components/community/WriteForm";
import { lessonTitle } from "@/lib/community/lesson";
import { getReader } from "@/lib/community/store";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "דיון חדש" };

/** The topic that fits the track of a lesson. */
const TRACK_TAGS: Record<string, string> = { basics: "basics", bagrut: "bagrut", mahat: "mahat", academic: "academic", licensing: "licensing" };

export default async function NewThreadPage({ searchParams }: { searchParams: Promise<{ lesson?: string; tag?: string; title?: string }> }) {
  const params = await searchParams;
  const path = typeof params.lesson === "string" ? params.lesson : "";
  const tag = typeof params.tag === "string" && Object.hasOwn(COMMUNITY_TAGS, params.tag) ? params.tag : undefined;
  const title = typeof params.title === "string" ? params.title.slice(0, 200) : undefined;
  const query = new URLSearchParams({ ...(path && { lesson: path }), ...(tag && { tag }), ...(title && { title }) });
  if (!(await getSessionUser())) redirect(`/login?callbackUrl=${encodeURIComponent(`/community/new${query.size ? `?${query}` : ""}`)}`);
  const [reader, lesson] = await Promise.all([getReader(), path ? lessonTitle(path) : null]);
  return (
    <>
      <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 dark:text-brand-300">
        → חזרה לקהילה
      </Link>
      <h1 className="mt-1 mb-4 text-2xl font-extrabold lg:text-3xl">דיון חדש</h1>
      <div className={withAside}>
        <div className={cn(sheet, "min-w-0 p-4 lg:p-8")}>
          {lesson && (
            <p className="mb-5 flex items-center gap-2 text-sm">
              <BookOpen className="size-4 shrink-0" aria-hidden />
              <span>
                השאלה תופיע גם בסוף השיעור <b>{lesson.title}</b>.
              </span>
            </p>
          )}
          {!reader ? (
            <p>בתצוגת מבקר אי אפשר לפרסם. מבקר רשום רואה כאן את טופס הדיון.</p>
          ) : reader.suspended ? (
            <SuspendedNote reader={reader} />
          ) : (
            <NewThreadForm me={{ id: reader.id, name: reader.name, named: reader.chosen !== null }} lesson={lesson ?? undefined} tag={tag ?? (lesson ? TRACK_TAGS[lesson.path.split("/")[0]!] : undefined)} title={title} />
          )}
        </div>
        <aside className="mt-6 text-sm leading-6 lg:sticky lg:top-24 lg:mt-0 lg:self-start">
          <p className="mb-2 font-bold">שאלה טובה מקבלת תשובה מהר</p>
          <ul className="list-disc space-y-1 ps-5 text-slate-700 dark:text-slate-300">
            <li>כותרת שאומרת מה השאלה, לא &quot;עזרה דחוף&quot;.</li>
            <li>הנתונים: מתח, זרם, חתך, אורך, סוג המתקן.</li>
            <li>מה כבר ניסיתם, ואיפה נתקעתם.</li>
            <li>בלי טלפון, כתובת או שם של לקוח.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
