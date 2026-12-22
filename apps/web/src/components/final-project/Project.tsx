import type { ReactNode } from "react";
import { loadRow, roundTo } from "@electricademy/calc";
import { readProjectFile } from "@/lib/projectFileStore";
import { emptyProjectFile, type ProjectFileState } from "@/lib/projectFile";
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
      בטבלה שלך, ל{biggest.load.name} נקבע מקדם ביקוש <Ltr>{plain(biggest.load.demandFactor)}</Ltr>, והוא תורם <Ltr>{plain(roundTo(biggest.demandKw, 1))} kW</Ltr> לביקוש. על מה מבוסס המקדם הזה?
    </>
  ) : (
    fallback
  );
  return <ExaminerQuestion id="loads" about={biggest ? `על שורה ${biggest.load.id} מהתיק שלך` : "על מפעל הדוגמה"} question={question} points={points} />;
}

/** Unit 1's checklist: what the site can check from the file comes first, then what only the learner can. */
export async function LoadsChecklist({ items }: { items: string[] }) {
  const { state } = await currentFile();
  const { panels, loads } = state.data;
  const emptyPanels = panels.filter((p) => !loads.some((l) => l.panel === p.id));
  const invalid = loads.filter((l) => {
    try {
      loadRow(l);
      return false;
    } catch {
      return true;
    }
  });
  const unexplained = loads.filter((l) => l.demandFactor < 1 && l.note.trim() === "");
  const auto: ChecklistItem[] = [
    { text: "בטבלה יש לפחות צרכן אחד", auto: loads.length > 0, note: "הטבלה ריקה" },
    {
      text: "בכל לוח יש לפחות צרכן אחד",
      auto: loads.length > 0 && emptyPanels.length === 0,
      note: emptyPanels.length > 0 ? `בלי צרכנים: ${emptyPanels.map((p) => p.name).join(", ")}` : "הטבלה ריקה",
    },
    { text: "כל השורות מחושבות בלי שגיאה", auto: loads.length > 0 && invalid.length === 0, note: invalid.length > 0 ? `שורות עם שגיאה: ${invalid.map((l) => l.id).join(", ")}` : "הטבלה ריקה" },
    {
      text: "לכל מקדם ביקוש קטן מ-1 כתוב נימוק",
      auto: loads.length > 0 && unexplained.length === 0,
      note: unexplained.length > 0 ? `בלי נימוק: ${unexplained.map((l) => l.id).join(", ")}` : "הטבלה ריקה",
    },
  ];
  return <Checklist id="loads" title="רשימת תיוג לפרק העומסים" items={[...auto, ...items.map((text) => ({ text }))]} />;
}
