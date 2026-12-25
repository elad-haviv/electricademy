"use client";

import Link from "next/link";
import { buttonClass, cn } from "@electricademy/ui";
import { mainCurrent, unitTasks } from "@/lib/finalProjectUnits";
import { UNIT_GUIDES } from "@/lib/unitGuides";
import { MAIN_BOARD_ID } from "@/lib/projectFile";
import { OpenProjectButton } from "./CourseShell";
import { Ltr } from "./fields";
import { num } from "./format";
import { useProject } from "./ProjectContext";

export interface UnitLesson {
  slug: string;
  title: string;
  href: string;
  /** null: the lesson is not written yet. */
  minutes: number | null;
  done: boolean;
  here: boolean;
}

/** "about three hours", from the minutes of the lessons that exist. */
function duration(minutes: number): string {
  if (minutes < 55) return `בערך ${Math.round(minutes / 5) * 5} דקות`;
  const halves = Math.round(minutes / 30);
  const whole = Math.floor(halves / 2);
  const name = whole === 1 ? "שעה" : whole === 2 ? "שעתיים" : `${whole} שעות`;
  return `בערך ${name}${halves % 2 ? " וחצי" : ""}`;
}

/** Opens a unit: what it is for, what the learner holds at the end, the lessons, and what to prepare. */
export function UnitIntro({ unit, lessons }: { unit: string; lessons: UnitLesson[] }) {
  const guide = UNIT_GUIDES[unit];
  if (!guide) return null;
  const written = lessons.filter((l) => l.minutes !== null);
  const heading = "mb-1 font-bold";
  return (
    <section aria-labelledby="unit-intro" className="lesson-widget mt-6 space-y-5 rounded-(--radius-card) bg-white p-5 ring-1 ring-slate-300 sm:p-6 dark:bg-slate-900 dark:ring-slate-700">
      <div>
        <h2 id="unit-intro" className="mb-1 text-xl font-extrabold">
          מה עושים ביחידה הזאת
        </h2>
        <p>{guide.what}</p>
      </div>
      <div className="border-s-4 border-emerald-600 ps-4 dark:border-emerald-400">
        <h3 className={heading}>מה יהיה לכם בסוף</h3>
        <p>{guide.result}</p>
      </div>
      {unit !== "loads" && unit !== "opening" && <Bring />}
      <div>
        <h3 className={heading}>
          {written.length === lessons.length ? `${lessons.length === 4 ? "ארבעה" : lessons.length} שיעורים, ${duration(written.reduce((sum, l) => sum + l.minutes!, 0))}` : `פתוח עכשיו: שיעור ${lessons.indexOf(written[0]!) + 1}`}
        </h3>
        <ol className="space-y-1">
          {lessons.map((l, i) => l.minutes !== null && (
            <li key={l.slug} className="flex items-start gap-3 py-1">
              <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold", l.done ? "bg-emerald-700 text-white" : l.here ? "bg-brand-700 text-white" : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100")}>
                {l.done ? "✓" : i + 1}
              </span>
              <span>
                {!l.here ? (
                  <Link href={l.href} className="text-brand-700 underline dark:text-brand-300">
                    {guide.steps[l.slug] ?? l.title}
                  </Link>
                ) : (
                  (guide.steps[l.slug] ?? l.title)
                )}{" "}
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {l.minutes} דק׳
                  {l.here && ", אתם כאן"}
                  {l.done && ", הושלם"}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {written.length < lessons.length && (
          <details className="mt-1 text-sm">
            <summary className="min-h-11 cursor-pointer content-center text-slate-700 dark:text-slate-300">עוד {lessons.length - written.length} שיעורים בהכנה</summary>
            <ul className="space-y-1 ps-9">
              {lessons.map((l, i) => l.minutes === null && <li key={l.slug}>{i + 1}. {guide.steps[l.slug] ?? l.title}</li>)}
            </ul>
          </details>
        )}
      </div>
      <div>
        <h3 className={heading}>מה להכין</h3>
        <ul className="list-disc space-y-0.5 ps-5">
          {guide.prepare.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
        <h3 className={heading}>{unit === "loads" || unit === "opening" ? "זו היחידה הראשונה שלכם?" : "בלי היחידות שלפני"}</h3>
        <p>{guide.standalone}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <OpenProjectButton className={buttonClass("secondary", "min-h-11")}>פתיחת תיק הפרויקט</OpenProjectButton>
        <span className="text-sm text-slate-600 dark:text-slate-400">התיק מראה מה מצופה ומה כבר מילאתם. אפשר לפתוח ולמזער אותו בכל שיעור.</span>
      </div>
    </section>
  );
}

/** What the learner brings from the load table to a later unit. */
function Bring() {
  const { live } = useProject();
  const current = mainCurrent(live);
  const panels = live.panels.filter((p) => p.id !== MAIN_BOARD_ID && live.loads.some((l) => l.panel === p.id)).length;
  return (
    <div>
      <h3 className="mb-1 font-bold">מה אתם מביאים לכאן</h3>
      {current === null ? (
        <p>
          טבלת העומסים שלכם עוד ריקה. אפשר לקרוא עם מפעל הדוגמה, ולמלא את שלכם ב
          <Link href="/tracks/final-project/loads/product" className="text-brand-700 underline dark:text-brand-300">
            יחידה 1
          </Link>
          .
        </p>
      ) : (
        <p>
          מטבלת העומסים שלכם: {panels === 1 ? "לוח אחד" : `${panels} לוחות`}, <Ltr className="font-bold">{num(current, 0)} A</Ltr> בהזנה הראשית.
        </p>
      )}
    </div>
  );
}

/** Two lines at the top of a later lesson: where the learner is coming from, and what this lesson adds. */
export function LessonLead({ unit, lesson }: { unit: string; lesson: string }) {
  const { live, started, incomplete, reasons } = useProject();
  const lead = UNIT_GUIDES[unit]?.leads[lesson];
  if (!lead) return null;
  let before = lead.before;
  if (!before && started === 0) before = lesson === "own-project" ? "עוד אין שורות בטבלה שלכם. מתחילים כאן, מהצרכן הגדול ביותר." : "הטבלה שלכם עוד ריקה. אפשר לתרגל כאן על הדוגמה, ולחזור אחרי שתמלאו אותה.";
  else if (!before) {
    const open = unitTasks(unit, live, { started, incomplete, reasons }).filter((t) => t.done === false).map((t) => t.text);
    before = `${started === 1 ? "יש שורה אחת בטבלה שלכם" : `יש ${started} שורות בטבלה שלכם`}.${lesson === "review" && open.length > 0 ? ` עוד פתוח: ${open.join("; ")}.` : ""}`;
  }
  return (
    <div className="lesson-widget mt-5 space-y-1 border-s-4 border-brand-400 ps-4">
      <p>
        <strong>עד עכשיו:</strong> {before}
      </p>
      <p>
        <strong>בשיעור הזה:</strong> {lead.now}
      </p>
    </div>
  );
}
