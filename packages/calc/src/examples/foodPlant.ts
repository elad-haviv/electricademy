import type { LoadKind, LoadRowInput } from "../loads";

/**
 * The example facility of the final-project course: a food plant with cold storage, phase A.
 * Generated from the facility design script (v0.2 load table); do not edit numbers by hand.
 * Starting methods follow decision ש4: K1 on a frequency converter, K2 and K3 on soft starters.
 * The course's unit tests check every published figure against this data.
 */
export interface ExampleLoad extends LoadRowInput {
  /** "<panel>-<running number>", e.g. "1-04". */
  id: string;
  /** Panel id: "MDB" for circuits fed directly from the main board, otherwise "1" … "7", "5.1". */
  panel: string;
  name: string;
  /** motor / vfd: rated power is shaft power; electric: rated power is electrical input. */
  kind: LoadKind;
  /** Starting method of a motor, in the course's Hebrew terms; null for non-motor loads. */
  start: string | null;
  /** Units normally running (used later for the motors' short-circuit contribution). */
  running: number;
  note: string;
}

export interface ExamplePanel {
  id: string;
  name: string;
  /** "E" essential busbar, "N" non-essential busbar. */
  bus: "E" | "N";
  /** Where the panel is fed from: "MDB-E", "MDB-N" or another panel id. */
  fedFrom: string;
  /** Feeder length (m); null for the circuits fed directly from the main board. */
  lengthM: number | null;
  /** Route / installation of the feeder, as described in the facility document. */
  install: string;
}

export const FOOD_PLANT_PANELS: readonly ExamplePanel[] = [
  { id: "MDB", name: "מעגלים ישירים מהלוח הראשי", bus: "E", fedFrom: "MDB-E", lengthM: null, install: "תעלה" },
  { id: "1", name: "ל-1 קירור", bus: "E", fedFrom: "MDB-E", lengthM: 25, install: "סולם כבלים" },
  { id: "2", name: "ל-2 שירותים", bus: "N", fedFrom: "MDB-N", lengthM: 40, install: "סולם כבלים" },
  { id: "3", name: "ל-3 קו ייצור", bus: "N", fedFrom: "MDB-N", lengthM: 60, install: "סולם כבלים וירידה בתעלה" },
  { id: "4", name: "ל-4 גג", bus: "N", fedFrom: "MDB-N", lengthM: 55, install: "פיר, ותעלה מכוסה שחשופה לשמש" },
  { id: "5", name: "ל-5 משרדים, קומת קרקע", bus: "N", fedFrom: "MDB-N", lengthM: 70, install: "סולם כבלים ותעלה" },
  { id: "5.1", name: "ל-5.1 משרדים, קומה א'", bus: "N", fedFrom: "5", lengthM: 15, install: "תעלה" },
  { id: "6", name: "ל-6 מאור וכוח", bus: "E", fedFrom: "MDB-E", lengthM: 85, install: "סולם כבלים" },
  { id: "7", name: "ל-7 בית משאבות", bus: "E", fedFrom: "MDB-E", lengthM: 180, install: "קבור בצנרת" },
];

export const FOOD_PLANT_LOADS: readonly ExampleLoad[] = [
  { id: "0-01", panel: "MDB", name: "חדר חשמל, פיקוד וגילוי אש", quantity: 1, ratedPowerKw: 8, efficiency: 1.0, powerFactor: 0.95, demandFactor: 0.75, phases: 3, kind: "electric", start: null, running: 1, note: "רוב הזמן בעומס חלקי" },
  { id: "0-02", panel: "MDB", name: "ארון תקשורת, במשרדים", quantity: 1, ratedPowerKw: 4, efficiency: 1.0, powerFactor: 0.95, demandFactor: 1.0, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי; פועל ברציפות; מוזן באל-פסק בשלב ב'" },
  { id: "1-01", panel: "1", name: "מדחס קירור K1", quantity: 1, ratedPowerKw: 90, efficiency: 0.92, powerFactor: 0.95, demandFactor: 0.8, phases: 3, kind: "vfd", start: "משנה תדר", running: 0, note: "הנצילות כוללת את משנה התדר; cos φ הוא גורם ההיסט" },
  { id: "1-02", panel: "1", name: "מדחס קירור K2", quantity: 1, ratedPowerKw: 90, efficiency: 0.95, powerFactor: 0.86, demandFactor: 0.8, phases: 3, kind: "motor", start: "מתנע רך", running: 1, note: "שלושת המדחסים עובדים יחד, ובשיא כל אחד בעומס של 80%" },
  { id: "1-03", panel: "1", name: "מדחס קירור K3", quantity: 1, ratedPowerKw: 90, efficiency: 0.95, powerFactor: 0.86, demandFactor: 0.8, phases: 3, kind: "motor", start: "מתנע רך", running: 1, note: "ננעל בעבודת גנרטור (שלב ב')" },
  { id: "1-04", panel: "1", name: "מפוחי מעבים", quantity: 6, ratedPowerKw: 5.5, efficiency: 0.895, powerFactor: 0.8, demandFactor: 0.8, phases: 3, kind: "motor", start: "ישירה", running: 6, note: "בשיא כולם עובדים, כל אחד בכ-80% מההספק הנקוב, לפי יצרן המעבה" },
  { id: "1-05", panel: "1", name: "מפוחי מאיידים", quantity: 12, ratedPowerKw: 1.1, efficiency: 0.84, powerFactor: 0.78, demandFactor: 1.0, phases: 3, kind: "motor", start: "ישירה", running: 12, note: "פועלים ברציפות" },
  { id: "1-06", panel: "1", name: "גופי הפשרה", quantity: 4, ratedPowerKw: 12, efficiency: 1.0, powerFactor: 1.0, demandFactor: 0.25, phases: 3, kind: "electric", start: null, running: 4, note: "הפשרה בתורות, חדר אחד בכל פעם" },
  { id: "1-07", panel: "1", name: "משאבות קירור", quantity: 2, ratedPowerKw: 7.5, efficiency: 0.9, powerFactor: 0.83, demandFactor: 0.5, phases: 3, kind: "motor", start: "ישירה", running: 1, note: "אחת בעבודה ואחת ברזרבה" },
  { id: "2-01", panel: "2", name: "מדחסי אוויר", quantity: 2, ratedPowerKw: 37, efficiency: 0.94, powerFactor: 0.85, demandFactor: 0.6, phases: 3, kind: "motor", start: "כוכב-משולש מובנה", running: 2, note: "מוביל ומסייע" },
  { id: "2-02", panel: "2", name: "מייבש אוויר", quantity: 1, ratedPowerKw: 4, efficiency: 1.0, powerFactor: 0.8, demandFactor: 1.0, phases: 3, kind: "electric", start: null, running: 1, note: "פועל ברציפות" },
  { id: "2-03", panel: "2", name: "משאבות שטיפה (CIP) ומים חמים", quantity: 2, ratedPowerKw: 7.5, efficiency: 0.9, powerFactor: 0.83, demandFactor: 0.5, phases: 3, kind: "motor", start: "ישירה", running: 2, note: "שטיפה בסוף משמרת" },
  { id: "3-01", panel: "3", name: "מטחנה", quantity: 1, ratedPowerKw: 55, efficiency: 0.945, powerFactor: 0.86, demandFactor: 0.8, phases: 3, kind: "motor", start: "מתנע רך", running: 1, note: "התנעה כבדה וארוכה" },
  { id: "3-02", panel: "3", name: "מערבלים", quantity: 3, ratedPowerKw: 11, efficiency: 0.915, powerFactor: 0.82, demandFactor: 0.6, phases: 3, kind: "motor", start: "ישירה", running: 3, note: "עבודה במנות" },
  { id: "3-03", panel: "3", name: "מסועים", quantity: 8, ratedPowerKw: 1.5, efficiency: 0.85, powerFactor: 0.78, demandFactor: 0.7, phases: 3, kind: "motor", start: "ישירה", running: 8, note: "חלקם עוצרים בין מנות" },
  { id: "3-04", panel: "3", name: "מכונת מילוי", quantity: 1, ratedPowerKw: 15, efficiency: 1.0, powerFactor: 0.8, demandFactor: 0.7, phases: 3, kind: "electric", start: null, running: 1, note: "הספק חשמלי לפי לוחית" },
  { id: "3-05", panel: "3", name: "מכונות אריזה", quantity: 2, ratedPowerKw: 10, efficiency: 1.0, powerFactor: 0.8, demandFactor: 0.7, phases: 3, kind: "electric", start: null, running: 2, note: "הספק חשמלי לפי לוחית" },
  { id: "3-06", panel: "3", name: "מנהרת כיווץ", quantity: 1, ratedPowerKw: 24, efficiency: 1.0, powerFactor: 1.0, demandFactor: 0.6, phases: 3, kind: "electric", start: null, running: 1, note: "גופי חימום עם תרמוסטט" },
  { id: "4-01", panel: "4", name: "יחידות מיזוג גג", quantity: 4, ratedPowerKw: 22, efficiency: 1.0, powerFactor: 0.85, demandFactor: 0.7, phases: 3, kind: "electric", start: null, running: 4, note: "הספק חשמלי של יחידה שלמה" },
  { id: "4-02", panel: "4", name: "מפוחי פליטה", quantity: 6, ratedPowerKw: 3, efficiency: 0.875, powerFactor: 0.8, demandFactor: 0.8, phases: 3, kind: "motor", start: "ישירה", running: 6, note: "רובם פועלים בשעות הייצור" },
  { id: "5-01", panel: "5", name: "מאור", quantity: 1, ratedPowerKw: 4, efficiency: 1.0, powerFactor: 0.95, demandFactor: 0.9, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי; הערכה עד יחידה 2" },
  { id: "5-02", panel: "5", name: "בתי תקע", quantity: 1, ratedPowerKw: 12, efficiency: 1.0, powerFactor: 0.9, demandFactor: 0.3, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי" },
  { id: "5-03", panel: "5", name: "מזגנים חד-מופעיים", quantity: 6, ratedPowerKw: 2.2, efficiency: 1.0, powerFactor: 0.9, demandFactor: 0.7, phases: 1, kind: "electric", start: null, running: 6, note: "חד-מופעי" },
  { id: "5-04", panel: "5", name: "מטבחון ודוד", quantity: 1, ratedPowerKw: 6, efficiency: 1.0, powerFactor: 1.0, demandFactor: 0.5, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי; שימוש לסירוגין" },
  { id: "5.1-01", panel: "5.1", name: "מאור", quantity: 1, ratedPowerKw: 4, efficiency: 1.0, powerFactor: 0.95, demandFactor: 0.9, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי; הערכה עד יחידה 2" },
  { id: "5.1-02", panel: "5.1", name: "בתי תקע", quantity: 1, ratedPowerKw: 12, efficiency: 1.0, powerFactor: 0.9, demandFactor: 0.3, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי" },
  { id: "5.1-03", panel: "5.1", name: "מזגנים חד-מופעיים", quantity: 6, ratedPowerKw: 2.2, efficiency: 1.0, powerFactor: 0.9, demandFactor: 0.7, phases: 1, kind: "electric", start: null, running: 6, note: "חד-מופעי" },
  { id: "6-01", panel: "6", name: "מאור אולם, מחסן וחוץ", quantity: 1, ratedPowerKw: 28, efficiency: 1.0, powerFactor: 0.95, demandFactor: 0.9, phases: 3, kind: "electric", start: null, running: 1, note: "גופי LED; הערכה עד יחידה 2" },
  { id: "6-02", panel: "6", name: "מטעני מלגזות", quantity: 4, ratedPowerKw: 10, efficiency: 1.0, powerFactor: 0.9, demandFactor: 0.6, phases: 3, kind: "electric", start: null, running: 4, note: "מנותקים בעבודת גנרטור (שלב ב')" },
  { id: "6-03", panel: "6", name: "רמפות ושערים", quantity: 6, ratedPowerKw: 1.5, efficiency: 0.85, powerFactor: 0.8, demandFactor: 0.3, phases: 3, kind: "motor", start: "ישירה", running: 0, note: "הפעלה קצרה" },
  { id: "6-04", panel: "6", name: "בתי תקע תלת-מופעיים", quantity: 1, ratedPowerKw: 30, efficiency: 1.0, powerFactor: 0.85, demandFactor: 0.2, phases: 3, kind: "electric", start: null, running: 1, note: "שימוש מזדמן" },
  { id: "6-05", panel: "6", name: "חימום רצפת מקפיא ומשקופים", quantity: 1, ratedPowerKw: 8, efficiency: 1.0, powerFactor: 1.0, demandFactor: 1.0, phases: 3, kind: "electric", start: null, running: 1, note: "פועל ברציפות" },
  { id: "7-01", panel: "7", name: "משאבות הגברת לחץ למים", quantity: 2, ratedPowerKw: 18.5, efficiency: 0.925, powerFactor: 0.85, demandFactor: 0.8, phases: 3, kind: "motor", start: "ישירה", running: 2, note: "שתיהן בעבודה, כל אחת ב-80% מההספק הנקוב" },
  { id: "7-02", panel: "7", name: "משאבת שמירת לחץ", quantity: 1, ratedPowerKw: 2.2, efficiency: 0.865, powerFactor: 0.8, demandFactor: 0.3, phases: 3, kind: "motor", start: "ישירה", running: 0, note: "פועלת לסירוגין" },
  { id: "7-03", panel: "7", name: "מאור ובתי תקע", quantity: 1, ratedPowerKw: 3, efficiency: 1.0, powerFactor: 0.95, demandFactor: 0.3, phases: 1, kind: "electric", start: null, running: 1, note: "חד-מופעי; שימוש מזדמן" },
];

/** Design constants of the example facility. */
export const FOOD_PLANT = {
  /** Line-to-line voltage (V). */
  voltage: 400,
  /** Simultaneity factor between the panels (designer's estimate). */
  simultaneity: 0.85,
  /** Design power factor used to size the transformer, before correction. */
  designPowerFactor: 0.8,
  panels: FOOD_PLANT_PANELS,
  loads: FOOD_PLANT_LOADS,
} as const;

/** The loads of one panel; with `withSubPanels`, also those of panels fed from it (5 → 5.1). */
export function foodPlantLoads(panelId: string, withSubPanels = true): ExampleLoad[] {
  const ids = new Set([panelId]);
  if (withSubPanels) for (const p of FOOD_PLANT_PANELS) if (p.fedFrom === panelId) ids.add(p.id);
  return FOOD_PLANT_LOADS.filter((l) => ids.has(l.panel));
}
