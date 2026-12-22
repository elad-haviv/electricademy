import { summarizeLoads, loadRow, type LoadRowResult } from "@electricademy/calc";
import { evaluateSaved } from "./circuitCard";
import { isCircuitStale, MAIN_BOARD_ID, type ProjectFileData, type ProjectLoad } from "./projectFile";

/**
 * What each written unit of the final-project course asks of the learner: the text of its introduction, the
 * line that opens each lesson, and the tasks shown in the project-file panel. Browser-safe.
 */

export interface UnitGuide {
  /** What the unit is for, in two or three sentences. */
  what: string;
  /** What the learner holds at the end. */
  result: string;
  /** Said about each lesson in the introduction, by lesson slug. */
  steps: Record<string, string>;
  prepare: string[];
  /** Where the learner stands without the units before it. */
  standalone: string;
  /** Opens a lesson after the first: what was done (empty: read from the learner's table), and what this lesson adds. */
  leads: Record<string, { before: string; now: string }>;
}

export const UNIT_GUIDES: Record<string, UnitGuide> = {
  loads: {
    what: "כל פרויקט חשמל מתחיל בשאלה אחת: כמה הספק המתקן צריך? ביחידה הזאת תרשמו את כל הצרכנים במתקן שלכם, ותחשבו את ההספק ואת הזרם של כל לוח. לפי המספרים האלה תבחרו בהמשך שנאי, כבלים ומפסקים.",
    result: "טבלת עומסים מלאה של המתקן, עם נימוק לכל מקדם ביקוש. זה פרק החישובים הראשון בספר הפרויקט.",
    steps: {
      product: "רואים דוגמה: איך מחשבים שורה, ואיך מסכמים לוח.",
      "hard-case": "פותרים מקרה קשה, ורושמים שורה ראשונה משלכם.",
      "own-project": "ממלאים את הטבלה שלכם. אפשר לחלק לשתי ישיבות.",
      review: "בודקים את הטבלה לפני ההגשה.",
    },
    prepare: ["רשימת הציוד במתקן שלכם, או תוכנית שלו.", "דפי נתונים או צילומי לוחיות של המנועים. לשיעור הראשון עוד לא צריך אותם.", "מחשבון."],
    standalone: "אפשר להתחיל כאן, בלי יחידה קודמת. צריך רק לדעת על איזה מתקן הפרויקט. עוד לא בחרתם? קראו את שני השיעורים הראשונים עם מפעל הדוגמה: מפעל מזון עם חדרי קירור, שמלווה את כל הקורס.",
    leads: {
      "hard-case": { before: "ראיתם איך מחשבים שורה ואיך מסכמים לוח.", now: "שלושה מדחסים באותו הספק שדורשים שלוש שורות. בסוף תרשמו את השורה הראשונה שלכם." },
      "own-project": { before: "", now: "ממלאים את שאר הצרכנים. בסוף כל לוח מסוכם, ולכל מקדם יש נימוק." },
      review: { before: "", now: "בודקים אותה כמו בוחן, ומתקנים לפני שממשיכים." },
    },
  },
  "single-line": {
    what: "טבלת העומסים אומרת כמה הספק צריך כל לוח. עכשיו מחליטים מי מזין את מי, ומשרטטים את זה. התרשים הוא השלד שעליו נבנים זרמי הקצר, הכבלים וההגנות.",
    result: "תרשים חד־קווי עקרוני של המתקן: מקור ההזנה, השנאי, הלוח הראשי ופסי הצבירה שלו, הלוחות המשניים, ושיטת ההגנה מפני חשמול. לצידו טבלת הלוחות.",
    steps: { product: "רואים דוגמה: מה יש בתרשים, ואיך מחלקים מתקן ללוחות.", "hard-case": "מה מוזן מהפסים החיוניים.", "own-project": "מחלקים את הלוחות שלכם ומשרטטים.", review: "בודקים את התרשים לפני ההגשה." },
    prepare: ["תוכנית של המבנה, או סקיצה עם המקום של כל לוח.", "רשימת הצרכנים שחייבים לעבוד גם בהפסקת חשמל."],
    standalone: "יחידות 2–4 עוד בהכנה. מה שצריך מהן מוסבר כאן.",
    leads: {},
  },
  "circuit-card": {
    what: "לכל הזנה ולכל מעגל בוחרים מבטח וכבל, ובודקים אותם. את הבחירה והבדיקות רושמים בכרטיס אחד לכל מעגל.",
    result: "כרטיס להזנה אחת שלכם, עם שתי בדיקות: העמסה ומפל מתח. כשהיחידה תהיה מלאה: טבלת כבלים והגנות לכל מעגל במתקן, גם עם בדיקות של זרם קצר ולולאת תקלה.",
    steps: {
      product: "כרטיס מעגל אחד, מההתחלה ועד הסוף.",
      "hard-case-loading": "העמסה בתעלה חשופה לשמש.",
      "hard-case-voltage-drop": "כבל שמספיק להעמסה ונכשל במפל המתח. בסוף ממלאים כרטיס להזנה שלכם.",
      "hard-case-short-circuit": "קצר בקצה הקו ועמידה תרמית.",
      "hard-case-fault-loop": "לולאת תקלה וזמן ניתוק.",
      "own-project": "ממלאים כרטיסים לשאר המעגלים.",
      review: "בודקים את הכרטיסים לפני ההגשה.",
    },
    prepare: ["אורך משוער של הקו לאחד הלוחות שלכם, ואיך הכבל מונח: בתעלה, בצינור או באדמה.", "מחשבון."],
    standalone: "יחידות 2–6 עוד בהכנה. מה שצריך מהן מוסבר כאן.",
    leads: {},
  },
};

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
      { id: "book", text: "הכרטיסים הועברו לספר" },
    ];
  }
  return [];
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
