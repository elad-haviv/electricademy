"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { consistency } from "@/lib/consistency";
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
  const order = [false, null, true];
  const wrong = items.filter((i) => i.ok === false).length;
  const open = items.filter((i) => i.ok === null).length;
  return (
    <section aria-label="בדיקת עקביות" className="lesson-widget my-8 rounded-2xl bg-white p-5 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <h3 className="!mt-0 text-lg font-bold">בדיקת העקביות של התיק שלי</h3>
      <p className="font-semibold">
        {wrong > 0 ? `${wrong === 1 ? "סתירה אחת" : `${wrong} סתירות`} לתיקון.` : open === items.length ? "עוד אין בתיק מה להשוות." : "אין סתירות במה שמולא."} {open > 0 && open < items.length && `${open} בדיקות מחכות לנתון.`}
      </p>
      <ul className="!mb-0 !list-none divide-y divide-slate-200 !ps-0 dark:divide-slate-800">
        {[...items].sort((a, b) => order.indexOf(a.ok) - order.indexOf(b.ok)).map((i) => (
          <li key={i.id} className="!my-0 flex gap-3 py-2.5">
            <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold", i.ok === null ? "ring-2 ring-slate-400 ring-inset" : i.ok ? "bg-emerald-700 text-white" : "bg-rose-700 text-white")}>
              {i.ok === null ? "" : i.ok ? "✓" : "✕"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="sr-only">{i.ok === null ? "חסר: " : i.ok ? "תואם: " : "סתירה: "}</span>
              <span className="font-semibold">{i.text}</span>
              <span className="block text-sm text-slate-700 dark:text-slate-300">
                <Mixed text={i.detail} />
                {i.ok !== true && (
                  <>
                    {" "}
                    <Link href={`/tracks/final-project/${i.href}`} className="inline-flex min-h-8 items-center text-brand-700 underline dark:text-brand-300">
                      לתיקון
                    </Link>
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
