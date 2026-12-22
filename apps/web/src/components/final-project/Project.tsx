"use client";

import { loadRow, roundTo } from "@electricademy/calc";
import { unitTasks } from "@/lib/finalProjectUnits";
import { Ltr } from "./fields";
import { plain } from "./format";
import { Checklist, ExaminerQuestion } from "./Practice";
import { useProject } from "./ProjectContext";

/** Lesson components of unit 1 that speak about the learner's own project file. */

/** The examiner question, asked about the largest consumer of the learner's own table. */
export function LoadsExaminerQuestion({ fallback, points }: { fallback: string; points: string[] }) {
  const { live } = useProject();
  const biggest = live.loads.map((load) => ({ load, demandKw: loadRow(load).demandKw })).sort((a, b) => b.demandKw - a.demandKw)[0];
  const question = biggest ? (
    <>
      בטבלה שלכם, לשורה &quot;{biggest.load.name}&quot; נקבע מקדם ביקוש <Ltr>{plain(biggest.load.demandFactor)}</Ltr>, והיא תורמת <Ltr>{plain(roundTo(biggest.demandKw, 1))} kW</Ltr> לביקוש. על מה מבוסס המקדם הזה?
    </>
  ) : (
    fallback
  );
  // The last point asks what a different factor would change; "if it were 1" makes no sense for a row that is at 1.
  const other = biggest && biggest.load.demandFactor >= 1 ? "0.8" : "1";
  const all = [...points, `מה היה משתנה בתוצאה אילו המקדם היה ${other}: ההספק של השורה, והזרם בהזנה ללוח.`];
  return <ExaminerQuestion id="loads" about={biggest ? `על שורה ${biggest.load.id} מהתיק שלכם` : "על מפעל הדוגמה"} question={question} points={all} />;
}

/** The unit's closing checklist: what the site can check from the file comes first, then what only the learner can. */
export function LoadsChecklist({ items }: { items: string[] }) {
  const { live, started, incomplete, reasons } = useProject();
  const auto = unitTasks("loads", live, { started, incomplete, reasons })
    .filter((t) => t.done !== undefined)
    .map((t) => ({ text: t.text, auto: t.done, note: t.detail ?? "הטבלה עוד ריקה" }));
  return <Checklist id="loads" title="רשימת תיוג לפרק העומסים" items={[...auto, ...items.map((text) => ({ text }))]} />;
}
