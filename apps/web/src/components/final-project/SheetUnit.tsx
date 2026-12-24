"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { consistency, type ConsistencyItem } from "@/lib/consistency";
import { unitTasks } from "@/lib/finalProjectUnits";
import { Mixed } from "./Mixed";
import { Checklist, ExaminerQuestion } from "./Practice";
import { useProject } from "./ProjectContext";

/** Closing components of the units that work with worksheets. */

/** The unit's checklist: what the site reads from the file first, then what only the learner can tell. */
export function UnitChecklist({ unit, title, items }: { unit: string; title: string; items: string[] }) {
  const { live, started, incomplete, reasons } = useProject();
  const auto = unitTasks(unit, live, { started, incomplete, reasons })
    .filter((t) => t.done !== undefined)
    .map((t) => ({ text: t.text, auto: t.done, note: t.detail ?? "עוד לא" }));
  return <Checklist id={unit} title={title} items={[...auto, ...items.map((text) => ({ text }))]} />;
}

/** Questions an examiner may ask, one card each. Ids are `<unit>`, `<unit>-2`, … */
export function ExaminerQuestions({ unit, questions }: { unit: string; questions: { question: string; points: string[]; about?: string }[] }): ReactNode {
  return questions.map((q, i) => <ExaminerQuestion key={i} id={i === 0 ? unit : `${unit}-${i + 1}`} about={q.about} question={q.question} points={q.points} />);
}

/** Unit 14: every place where two chapters of the learner's file must agree. */
export function ConsistencyReport() {
  const { live } = useProject();
  const items = consistency(live);
  const wrong = items.filter((i) => i.ok === false);
  const open = items.filter((i) => i.ok === null);
  const fine = items.filter((i) => i.ok === true);
  /** The link carries a mark, so the lesson it opens can offer the way back here. */
  const to = (href: string) => `/tracks/final-project/${href.replace(/#|$/, "?from=check$&")}`;
  const link = "inline-flex min-h-11 items-center font-semibold text-brand-700 underline dark:text-brand-300";
  const row = (i: ConsistencyItem) => (
    <li key={i.id} className="!my-0 flex gap-3 py-2.5">
      <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold", i.ok === null ? "ring-2 ring-slate-400 ring-inset" : i.ok ? "bg-emerald-700 text-white" : "bg-rose-700 text-white")}>
        {i.ok === null ? "" : i.ok ? "✓" : "✕"}
      </span>
      <div className="min-w-0 flex-1">
        <span className="sr-only">{i.ok === null ? "חסר: " : i.ok ? "תואם: " : "סתירה: "}</span>
        <span className="font-semibold">{i.text}</span>
        {i.sides && i.ok !== null ? (
          <div className="flex flex-wrap gap-x-6 text-sm">
            {i.sides.map((side) => (
              <span key={side.label} className="inline-flex flex-wrap items-center gap-x-1.5">
                {i.ok ? side.label : <Link href={to(side.href)} className={link}>{side.label}</Link>}: <Mixed text={side.value ?? ""} />
              </span>
            ))}
          </div>
        ) : (
          <div className="text-sm text-slate-700 dark:text-slate-300">
            <Mixed text={i.detail} />{" "}
            {i.ok !== true && (
              <Link href={to(i.sides?.find((side) => side.value === null)?.href ?? i.href)} className={link}>
                {i.ok === null ? "להשלמה" : "לתיקון"}
              </Link>
            )}
          </div>
        )}
      </div>
    </li>
  );
  const list = "!my-0 !list-none divide-y divide-slate-200 !ps-0 dark:divide-slate-800";
  const more = (title: string, rows: ConsistencyItem[]) =>
    rows.length > 0 && (
      <details className="border-t border-slate-200 dark:border-slate-800">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">
          {title}: <bdi>{rows.length}</bdi>
        </summary>
        <ul className={list}>{rows.map(row)}</ul>
      </details>
    );
  return (
    <section id="consistency" aria-label="בדיקת עקביות" className="lesson-widget my-8 scroll-mt-16 rounded-2xl bg-white p-5 ring-1 ring-slate-300 lg:scroll-mt-36 dark:bg-slate-900 dark:ring-slate-700">
      <h3 className="!mt-0 text-lg font-bold">בדיקת העקביות של התיק שלי</h3>
      <p className="mb-2 font-semibold">
        {wrong.length > 0 ? `${wrong.length === 1 ? "סתירה אחת" : `${wrong.length} סתירות`} לתיקון.` : open.length === items.length ? "עוד אין בתיק מה להשוות." : "אין סתירות במה שמולא."}
      </p>
      {wrong.length > 0 && <ul className={list}>{wrong.map(row)}</ul>}
      {more("מחכות לנתון", open)}
      {more("תואמות", fine)}
    </section>
  );
}
