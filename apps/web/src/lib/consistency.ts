import { mainBoardFault } from "@electricademy/calc";
import { mainCurrent } from "./finalProjectUnits";
import { isCircuitStale, MAIN_BOARD_ID, type ProjectFileData } from "./projectFile";
import { sheetRows, sheetValue } from "./projectSheets";
import { mainDemand, sourceOf } from "./sheetDefs";

/** Do the chapters of the learner's file agree with one another? Unit 14 checks the whole file this way. */
export interface ConsistencyItem {
  id: string;
  text: string;
  /** null: one of the two sides is still missing. */
  ok: boolean | null;
  detail: string;
  /** Path of the lesson where it is put right, under the course. */
  href: string;
  /** The two chapters that are compared, each with its own value and place. */
  sides?: { label: string; value: string | null; href: string }[];
}

interface Side {
  label: string;
  value: number | null;
  /** The worksheet, as `unit#sheet`; the load table when it is left out. */
  at?: string;
}
const place = (at?: string) => {
  if (!at) return "loads/own-project#load-table";
  const [unit, sheet] = at.split("#");
  return `${unit}/own-project#sheet-${sheet}`;
};

const close = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance * Math.max(Math.abs(a), Math.abs(b));
const show = (v: number, digits = 1) => String(Number(v.toFixed(digits)));

export function consistency(file: ProjectFileData): ConsistencyItem[] {
  const items: ConsistencyItem[] = [];
  const pair = (id: string, text: string, a: Side, b: Side, unit: string, tolerance?: number) => {
    const sides = [a, b].map((s) => ({ label: s.label, value: s.value === null ? null : `${show(s.value)} ${unit}`, href: place(s.at) }));
    const gone = sides.filter((s) => s.value === null).map((s) => s.label);
    items.push({ id, text, href: sides[1]!.href, sides, ok: a.value === null || b.value === null ? null : close(a.value, b.value, tolerance), detail: gone.length > 0 ? `חסר: ${gone.join(", ")}` : "" });
  };

  const demand = mainDemand(file);
  pair("p-transformer", "ההספק שלפיו נבחר השנאי", { label: "טבלת העומסים", value: demand?.demandKw ?? null }, { label: "יחידה 4, השנאי", value: sheetValue(file, "transformer", "p"), at: "transformer#transformer" }, "kW");
  pair("p-capacitors", "ההספק שלפיו נבחרו הקבלים", { label: "טבלת העומסים", value: demand?.demandKw ?? null }, { label: "יחידה 11, הקבלים", value: sheetValue(file, "capacitors", "p"), at: "power-factor#capacitors" }, "kW");
  pair("kva-fault", "אותו שנאי בבחירה ובחישוב הקצר", { label: "יחידה 4, השנאי", value: sheetValue(file, "transformer", "kva"), at: "transformer#transformer" }, { label: "יחידה 6, הקצר", value: sheetValue(file, "fault", "kva"), at: "short-circuit#fault" }, "kVA", 0);
  pair("uk-fault", "אותו מתח קצר בבחירה ובחישוב הקצר", { label: "יחידה 4, השנאי", value: sheetValue(file, "transformer", "uk"), at: "transformer#transformer" }, { label: "יחידה 6, הקצר", value: sheetValue(file, "fault", "uk"), at: "short-circuit#fault" }, "%", 0);
  pair("kva-room", "אותו שנאי בבחירה ובחדר השנאי", { label: "יחידה 4, השנאי", value: sheetValue(file, "transformer", "kva"), at: "transformer#transformer" }, { label: "יחידה 12, החדר", value: sheetValue(file, "substation", "kva"), at: "substation#substation" }, "kVA", 0);
  const source = sourceOf(file);
  pair("ip-busbar", "זרם השיא שלפיו חושבו פסי הצבירה", { label: "יחידה 6, הקצר", value: source ? mainBoardFault(source).peakKa : null, at: "short-circuit#fault" }, { label: "יחידה 8, פסי הצבירה", value: sheetValue(file, "busbar", "ip"), at: "switchgear#busbar" }, "kA");

  const names = (id: string) => new Set(sheetRows(file, id).map((r) => r.values.name?.trim()).filter(Boolean));
  const missing = (id: string, text: string, href: string, wanted: string[], have: Set<string | undefined>) => {
    const gone = wanted.filter((n) => !have.has(n.trim()));
    items.push({ id, text, href, ok: wanted.length === 0 || have.size === 0 ? null : gone.length === 0, detail: wanted.length === 0 ? "חסר: טבלת העומסים" : have.size === 0 ? "חסר: הגיליון של היחידה עוד ריק" : gone.length === 0 ? `כל ה-${wanted.length} נמצאים` : `חסרים: ${gone.join(", ")}` });
  };
  missing("motors", "כל מנוע שבטבלת העומסים נמצא בטבלת המנועים", "motors/own-project#sheet-motors", file.loads.filter((l) => l.kind !== "electric").map((l) => l.name), names("motors"));
  const panels = file.panels.filter((p) => file.loads.some((l) => l.panel === p.id));
  missing("boards", "כל לוח שבטבלת העומסים נמצא בטבלת הלוחות", "single-line/own-project#sheet-boards", panels.map((p) => p.name), names("boards"));
  missing("shock", "לכל לוח נקבעה הגנה מפני חשמול", "earthing/own-project#sheet-shock", panels.map((p) => p.name), names("shock"));

  const fed = panels.filter((p) => p.id !== MAIN_BOARD_ID);
  const cards = Object.values(file.circuits);
  const without = fed.filter((p) => !cards.some((c) => c.sourcePanel === p.id));
  items.push({ id: "cards", text: "לכל הזנה ללוח יש כרטיס מעגל", href: "circuit-card/own-project", ok: fed.length === 0 || cards.length === 0 ? null : without.length === 0, detail: fed.length === 0 || cards.length === 0 ? "עוד אין כרטיסים" : without.length === 0 ? `${fed.length} הזנות` : `חסרים: ${without.map((p) => p.name).join(", ")}` });
  const stale = cards.filter((c) => isCircuitStale(file, c));
  items.push({ id: "stale", text: "אף כרטיס לא נשמר לפני השינוי האחרון בטבלת העומסים", href: "circuit-card/own-project", ok: cards.length === 0 ? null : stale.length === 0, detail: cards.length === 0 ? "עוד אין כרטיסים" : stale.length === 0 ? "כולם עדכניים" : `לבדוק מחדש: ${stale.map((c) => c.name).join(", ")}` });

  const current = mainCurrent(file);
  const incomer = sheetRows(file, "switchgear").flatMap((r) => (r.values.type === "מפסק אוויר" ? [Number(r.values.set)] : []))[0];
  items.push({ id: "incomer", text: "כיול המפסק הראשי גדול מזרם המתקן", href: "switchgear/own-project#sheet-switchgear", ok: current === null || !incomer ? null : incomer >= current, detail: current === null || !incomer ? "חסר: מפסק ראשי, מסוג מפסק אוויר, בטבלת הציוד" : `${show(incomer, 0)} A מול ${show(current, 0)} A` });
  return items;
}
