import type { ReactNode } from "react";
import { loadRow, roundTo } from "@electricademy/calc";
import { readProjectFile } from "@/lib/projectFileStore";
import { emptyProjectFile, MAIN_BOARD_ID, type ProjectFileState } from "@/lib/projectFile";
import { getSessionUser } from "@/lib/session";
import { CircuitCard } from "./CircuitCard";
import { Ltr } from "./fields";
import { plain } from "./format";
import { LoadTable } from "./LoadTable";
import { Checklist, ExaminerQuestion, type ChecklistItem } from "./Practice";

/** Server side of the lesson components that work on the learner's own project file. */

async function currentFile(): Promise<{ state: ProjectFileState; signedIn: boolean }> {
  const user = await getSessionUser();
  if (!user) return { state: { data: emptyProjectFile(), revision: 0 }, signedIn: false };
  return { state: await readProjectFile(user.id), signedIn: true };
}

const loginHref = (path: string) => `/login?callbackUrl=${encodeURIComponent(path)}`;

export async function ProjectLoadTable() {
  const { state, signedIn } = await currentFile();
  return <LoadTable initial={state} signedIn={signedIn} loginHref={loginHref("/tracks/final-project/loads/own-project")} />;
}

export async function ProjectCircuitCard() {
  const { state, signedIn } = await currentFile();
  return <CircuitCard initial={state} signedIn={signedIn} loginHref={loginHref("/tracks/final-project/circuit-card/hard-case-voltage-drop")} />;
}

/** Unit 1's examiner question, asked about the largest consumer of the learner's own table. */
export async function LoadsExaminerQuestion({ fallback, points }: { fallback: string; points: string[] }) {
  // The last point asks what a different factor would change; "if it were 1" makes no sense for a row that is at 1.
  const { state } = await currentFile();
  const biggest = state.data.loads
    .flatMap((load) => {
      try {
        return [{ load, demandKw: loadRow(load).demandKw }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.demandKw - a.demandKw)[0];
  const question: ReactNode = biggest ? (
    <>
      בטבלה שלכם, לשורה &quot;{biggest.load.name}&quot; נקבע מקדם ביקוש <Ltr>{plain(biggest.load.demandFactor)}</Ltr>, והיא תורמת <Ltr>{plain(roundTo(biggest.demandKw, 1))} kW</Ltr> לביקוש. על מה מבוסס המקדם הזה?
    </>
  ) : (
    fallback
  );
  const other = biggest && biggest.load.demandFactor >= 1 ? "0.8" : "1";
  const all = [...points, `מה היה משתנה בתוצאה אילו המקדם היה ${other}: ההספק של השורה, והזרם בהזנה ללוח.`];
  return <ExaminerQuestion id="loads" about={biggest ? `על שורה ${biggest.load.id} מהתיק שלכם` : "על מפעל הדוגמה"} question={question} points={all} />;
}

/** Unit 1's checklist: what the site can check from the file comes first, then what only the learner can. */
export async function LoadsChecklist({ items }: { items: string[] }) {
  const { state } = await currentFile();
  const { panels, loads } = state.data;
  // The main board's entry may stay empty: not every installation has circuits that leave the main board directly.
  const emptyPanels = panels.filter((p) => p.id !== MAIN_BOARD_ID && !loads.some((l) => l.panel === p.id));
  const invalid = loads.filter((l) => {
    try {
      loadRow(l);
      return false;
    } catch {
      return true;
    }
  });
  const unexplained = loads.filter((l) => l.note.trim() === "");
  const auto: ChecklistItem[] = [
    { text: "בטבלה יש לפחות שורה אחת", auto: loads.length > 0, note: "הטבלה ריקה" },
    {
      text: "בכל לוח שפתחתם יש לפחות שורה אחת",
      auto: loads.length > 0 && emptyPanels.length === 0,
      note: emptyPanels.length > 0 ? `בלי צרכנים: ${emptyPanels.map((p) => p.name).join(", ")}` : "הטבלה ריקה",
    },
    { text: "כל השורות מחושבות בלי שגיאה", auto: loads.length > 0 && invalid.length === 0, note: invalid.length > 0 ? `שורות עם שגיאה: ${invalid.map((l) => l.id).join(", ")}` : "הטבלה ריקה" },
    {
      text: "לכל מקדם ביקוש כתוב נימוק, גם כשהוא 1",
      auto: loads.length > 0 && unexplained.length === 0,
      note: unexplained.length > 0 ? `בלי נימוק: ${unexplained.map((l) => l.id).join(", ")}` : "הטבלה ריקה",
    },
    { text: "למקדם הבו־זמניות כתוב נימוק", auto: loads.length > 0 && state.data.simultaneityNote.trim() !== "", note: loads.length > 0 ? "חסר נימוק, בתחתית הטבלה" : "הטבלה ריקה" },
  ];
  return <Checklist id="loads" title="רשימת תיוג לפרק העומסים" items={[...auto, ...items.map((text) => ({ text }))]} />;
}
