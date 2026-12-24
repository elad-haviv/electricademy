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
}

const close = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance * Math.max(Math.abs(a), Math.abs(b));
const show = (v: number, digits = 1) => String(Number(v.toFixed(digits)));

export function consistency(file: ProjectFileData): ConsistencyItem[] {
  const items: ConsistencyItem[] = [];
  const pair = (id: string, text: string, href: string, a: number | null, b: number | null, unit: string, tolerance?: number) =>
    items.push({ id, text, href, ok: a === null || b === null ? null : close(a, b, tolerance), detail: a === null || b === null ? "עוד חסר נתון באחד הפרקים" : `${show(a)} ${unit} מול ${show(b)} ${unit}` });

  const demand = mainDemand(file);
  pair("p-transformer", "ההספק בטבלת העומסים וההספק שלפיו נבחר השנאי", "transformer/own-project", demand?.demandKw ?? null, sheetValue(file, "transformer", "p"), "kW");
  pair("p-capacitors", "ההספק בטבלת העומסים וההספק שלפיו נבחרו הקבלים", "power-factor/own-project", demand?.demandKw ?? null, sheetValue(file, "capacitors", "p"), "kW");
  pair("kva-fault", "השנאי ביחידה 4 והשנאי בחישוב הקצר", "short-circuit/own-project", sheetValue(file, "transformer", "kva"), sheetValue(file, "fault", "kva"), "kVA", 0);
  pair("uk-fault", "מתח הקצר ביחידה 4 ובחישוב הקצר", "short-circuit/own-project", sheetValue(file, "transformer", "uk"), sheetValue(file, "fault", "uk"), "%", 0);
  pair("kva-room", "השנאי ביחידה 4 והשנאי בחדר השנאי", "substation/own-project", sheetValue(file, "transformer", "kva"), sheetValue(file, "substation", "kva"), "kVA", 0);
  const source = sourceOf(file);
  pair("ip-busbar", "זרם השיא ביחידה 6 וזה שלפיו חושבו פסי הצבירה", "switchgear/own-project", source ? mainBoardFault(source).peakKa : null, sheetValue(file, "busbar", "ip"), "kA");

  const names = (id: string) => new Set(sheetRows(file, id).map((r) => r.values.name?.trim()).filter(Boolean));
  const missing = (id: string, text: string, href: string, wanted: string[], have: Set<string | undefined>) => {
    const gone = wanted.filter((n) => !have.has(n.trim()));
    items.push({ id, text, href, ok: wanted.length === 0 || have.size === 0 ? null : gone.length === 0, detail: wanted.length === 0 || have.size === 0 ? "עוד חסר נתון באחד הפרקים" : gone.length === 0 ? `כל ה-${wanted.length} נמצאים` : `חסרים: ${gone.join(", ")}` });
  };
  missing("motors", "כל מנוע שבטבלת העומסים נמצא בטבלת המנועים", "motors/own-project", file.loads.filter((l) => l.kind !== "electric").map((l) => l.name), names("motors"));
  const panels = file.panels.filter((p) => file.loads.some((l) => l.panel === p.id));
  missing("boards", "כל לוח שבטבלת העומסים נמצא בטבלת הלוחות", "single-line/own-project", panels.map((p) => p.name), names("boards"));
  missing("shock", "לכל לוח נקבעה הגנה מפני חשמול", "earthing/own-project", panels.map((p) => p.name), names("shock"));

  const fed = panels.filter((p) => p.id !== MAIN_BOARD_ID);
  const cards = Object.values(file.circuits);
  const without = fed.filter((p) => !cards.some((c) => c.sourcePanel === p.id));
  items.push({ id: "cards", text: "לכל הזנה ללוח יש כרטיס מעגל", href: "circuit-card/own-project", ok: fed.length === 0 || cards.length === 0 ? null : without.length === 0, detail: fed.length === 0 || cards.length === 0 ? "עוד אין כרטיסים" : without.length === 0 ? `${fed.length} הזנות` : `חסרים: ${without.map((p) => p.name).join(", ")}` });
  const stale = cards.filter((c) => isCircuitStale(file, c));
  items.push({ id: "stale", text: "אף כרטיס לא נשמר לפני השינוי האחרון בטבלת העומסים", href: "circuit-card/own-project", ok: cards.length === 0 ? null : stale.length === 0, detail: cards.length === 0 ? "עוד אין כרטיסים" : stale.length === 0 ? "כולם עדכניים" : `לבדוק מחדש: ${stale.map((c) => c.name).join(", ")}` });

  const current = mainCurrent(file);
  const incomer = sheetRows(file, "switchgear").flatMap((r) => (r.values.type === "מפסק אוויר" ? [Number(r.values.set)] : []))[0];
  items.push({ id: "incomer", text: "כיול המפסק הראשי גדול מזרם המתקן", href: "switchgear/own-project", ok: current === null || !incomer ? null : incomer >= current, detail: current === null || !incomer ? "עוד חסר מפסק ראשי בטבלת הציוד" : `${show(incomer, 0)} A מול ${show(current, 0)} A` });
  return items;
}
