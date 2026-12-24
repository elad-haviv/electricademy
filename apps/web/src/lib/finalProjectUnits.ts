import { summarizeLoads, loadRow, type LoadRowResult } from "@electricademy/calc";
import { evaluateSaved } from "./circuitCard";
import { sheetProgress } from "./projectSheets";
import { unitSheets } from "./sheetDefs";
import { UNIT_GUIDES } from "./unitGuides";
import { isCircuitStale, MAIN_BOARD_ID, type ProjectFileData, type ProjectLoad } from "./projectFile";

/**
 * What each unit of the final-project course asks of the learner: the tasks shown in the project-file panel,
 * read from the file where they can be. The texts are in `unitGuides`. Browser-safe.
 */

export interface UnitTask {
  id: string;
  text: string;
  /** Read from the file; undefined for a task the learner ticks. */
  done?: boolean;
  /** Progress such as 12/14, or what is still missing. */
  detail?: string;
}

/** The table's state that the saved file does not show. */
export interface TableProgress {
  started: number;
  incomplete: number;
  reasons: number;
}

export const emptyPanels = (data: ProjectFileData) => data.panels.filter((p) => p.id !== MAIN_BOARD_ID && !data.loads.some((l) => l.panel === p.id));

/** What the unit expects, checked against the learner's file. Shared by the panel and the unit's closing checklist. */
export function unitTasks(unit: string, data: ProjectFileData, progress: TableProgress): UnitTask[] {
  const { loads } = data;
  /** Two tasks for every worksheet of the unit: it is filled in, and what it calculates is in order. */
  const sheets = unitSheets(unit).flatMap((def): UnitTask[] => {
    const p = sheetProgress(def, data);
    const filled: UnitTask = {
      id: `sheet-${def.id}`,
      text: def.single ? `הגיליון "${def.title}" מלא` : `${def.title}: כל השורות שהתחלתם מלאות`,
      done: p.started > 0 && p.complete === p.started,
      detail: def.single ? undefined : p.started > 0 ? `${p.complete}/${p.started}` : "עוד אין שורות",
    };
    const sound: UnitTask = { id: `checks-${def.id}`, text: `${def.title}: כל הבדיקות עוברות`, done: p.complete > 0 && p.passing === p.complete, detail: !def.single && p.complete > 0 ? `${p.passing}/${p.complete}` : undefined };
    return def.evaluate ? [filled, sound] : [filled];
  });
  const manual: UnitTask[] = UNIT_GUIDES[unit]?.manual ?? [];
  if (unit === "loads") {
    const empty = emptyPanels(data);
    return [
      {
        id: "panels",
        text: "בכל לוח שפתחתם יש צרכנים",
        done: loads.length > 0 && empty.length === 0,
        detail: loads.length === 0 ? "הטבלה עוד ריקה" : empty.length > 0 ? `בלי צרכנים: ${empty.map((p) => p.name).join(", ")}` : undefined,
      },
      { id: "rows", text: "כל השורות שהתחלתם מלאות", done: progress.started > 0 && progress.incomplete === 0, detail: progress.started > 0 ? `${progress.started - progress.incomplete}/${progress.started}` : undefined },
      { id: "reasons", text: "נימוק לכל מקדם ביקוש, גם כשהוא 1", done: progress.started > 0 && progress.reasons === progress.started, detail: progress.started > 0 ? `${progress.reasons}/${progress.started}` : undefined },
      { id: "simultaneity", text: "מקדם בו־זמניות, עם נימוק", done: loads.length > 0 && data.simultaneityNote.trim() !== "", detail: loads.length > 0 && data.simultaneityNote.trim() === "" ? "חסר נימוק, מתחת לטבלה" : undefined },
      { id: "all", text: "כל הצרכנים שבמתקן רשומים" },
      { id: "book", text: "הטבלה הועברה לספר" },
    ];
  }
  if (unit === "single-line") {
    const empty = emptyPanels(data);
    return [
      { id: "loads", text: "טבלת העומסים מלאה, ובכל לוח יש צרכנים", done: loads.length > 0 && empty.length === 0 && progress.incomplete === 0, detail: loads.length === 0 ? "הטבלה עוד ריקה" : undefined },
      ...sheets,
      { id: "feeds", text: "עברתם על כל לוח ובדקתם ממי הוא מוזן" },
      { id: "drawing", text: "התרשים משורטט בספר" },
    ];
  }
  if (unit === "circuit-card") {
    const cards = Object.values(data.circuits);
    const fed = data.panels.filter((p) => p.id !== MAIN_BOARD_ID && loads.some((l) => l.panel === p.id));
    const withCard = fed.filter((p) => cards.some((c) => c.sourcePanel === p.id)).length;
    const stale = cards.filter((c) => isCircuitStale(data, c)).length;
    const passing = cards.filter((c) => {
      const e = evaluateSaved(data, c);
      return e !== null && e.loadingState === "ok" && e.withinLimit;
    }).length;
    return [
      { id: "feeders", text: "כרטיס להזנה של כל לוח", done: fed.length > 0 && withCard === fed.length, detail: fed.length > 0 ? `${withCard}/${fed.length}` : "אין עוד לוחות בטבלת העומסים" },
      { id: "checks", text: "בכל כרטיס ההעמסה תקינה, והמפל עד סוף הקטע בתוך 3%", done: cards.length > 0 && passing === cards.length, detail: cards.length > 0 ? `${passing}/${cards.length}` : undefined },
      { id: "stale", text: "אין כרטיסים לבדוק מחדש", done: cards.length > 0 && stale === 0, detail: stale > 0 ? `לבדוק מחדש: ${stale}` : undefined },
      ...sheets,
      { id: "book", text: "הכרטיסים הועברו לספר" },
    ];
  }
  return [...sheets, ...manual];
}

export function rowResults(loads: readonly ProjectLoad[]): LoadRowResult[] {
  return loads.flatMap((l) => {
    try {
      return [loadRow(l)];
    } catch {
      return [];
    }
  });
}

/** Current of the main feeder after simultaneity (A); null for an empty table. */
export function mainCurrent(data: ProjectFileData): number | null {
  const rows = rowResults(data.loads);
  return rows.length === 0 ? null : summarizeLoads(rows, { simultaneity: data.simultaneity }).current;
}
