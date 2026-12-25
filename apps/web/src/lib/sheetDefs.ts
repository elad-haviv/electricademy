import {
  analogSignal,
  busbarCheck,
  capacitorCurrent,
  C_MAX,
  certainTrip,
  coolingAirflow,
  correctionKvar,
  dcDrop,
  dischargeResistor,
  distortedCurrent,
  generatorCheck,
  lineEndMaxKa,
  lineEndMin,
  loadRow,
  loopSource,
  luminairesNeeded,
  mainBoardFault,
  maintainedIlluminance,
  nearResonance,
  normalInverseTime,
  overloadTimeRatio,
  parallelShare,
  quickFaultKa,
  resonanceOrder,
  roomIndex,
  summarizeLoads,
  surgeLevel,
  threePhaseKva,
  transformerLosses,
  upsBattery,
  withstandEnergy,
  type LineInput,
} from "@electricademy/calc";
import { MAIN_BOARD_ID, panelLoads, type ProjectFileData } from "./projectFile";
import { evaluateRow, sheetNumber, sheetRows, sheetValue, type SheetCheck, type SheetDef, type SheetField, type SheetOutput, type SheetRow } from "./projectSheets";

/** The worksheets of the course, unit by unit, each with the example facility's rows. */

const f = (v: number, digits = 1) => (Number.isFinite(v) ? v.toFixed(digits) : "–");
const out = (label: string, value: number, digits: number, unit?: string): SheetOutput => ({ label, value: f(value, digits), unit });
const check = (ok: boolean, yes: string, no: string): SheetCheck => ({ ok, text: ok ? yes : no });
const opts = (...values: string[]) => values.map((v) => ({ value: v, label: v }));
const name = (label: string, hint?: string): SheetField => ({ key: "name", label, kind: "text", hint });
const num = (key: string, label: string, unit?: string, extra: Partial<SheetField> = {}): SheetField => ({ key, label, unit, kind: "number", ...extra });
const why = (label = "הנימוק", extra: Partial<SheetField> = {}): SheetField => ({ key: "why", label, kind: "long", ...extra });

const safeRows = (loads: ProjectFileData["loads"]) =>
  loads.flatMap((l) => {
    try {
      return [loadRow(l)];
    } catch {
      return [];
    }
  });
/** Demand of the whole installation after simultaneity; null for an empty load table. */
export function mainDemand(file: ProjectFileData) {
  const rows = safeRows(file.loads);
  return rows.length === 0 ? null : summarizeLoads(rows, { simultaneity: file.simultaneity });
}
const panelByName = (file: ProjectFileData, label: string) => file.panels.find((p) => p.name.trim() === label.trim());
const panelDemandOf = (file: ProjectFileData, id: string) => summarizeLoads(safeRows(panelLoads(file, id, id !== MAIN_BOARD_ID)));
const feedPanels = (file: ProjectFileData) => file.panels.filter((p) => file.loads.some((l) => l.panel === p.id));
const near = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= Math.abs(b) * tolerance;

/** Demand of the panels that the learner put on the essential busbars. */
export function essentialDemand(file: ProjectFileData) {
  const names = sheetRows(file, "boards").filter((r) => r.values.bus === "E").map((r) => r.values.name ?? "");
  // A sub-panel is already counted in the panel that feeds it.
  const ids = names.flatMap((label) => panelByName(file, label)?.id ?? []).filter((id) => !file.panels.some((p) => p.id === id && p.fedFrom !== null));
  if (ids.length === 0) return null;
  return summarizeLoads(safeRows(ids.flatMap((id) => panelLoads(file, id, id !== MAIN_BOARD_ID))));
}

/** The source behind the main board, from the learner's short-circuit sheet. */
export function sourceOf(file: ProjectFileData) {
  const v = (key: string) => sheetValue(file, "fault", key);
  const [faultLevelMva, ratedKva, ukPercent, loadLossKw] = [v("sk"), v("kva"), v("uk"), v("pk")];
  if (!faultLevelMva || !ratedKva || !ukPercent || !loadLossKw) return null;
  return { faultLevelMva, ratedKva, ukPercent, loadLossKw, motorCurrent: v("motors") ?? 0 };
}

/** Rated current of the motors that can feed a fault: those in the load table that are not on a converter. */
export function motorCurrentOf(file: ProjectFileData): number {
  return file.loads.filter((l) => l.kind === "motor").reduce((sum, l) => {
    const [r] = safeRows([l]);
    return sum + (r ? r.unitCurrent * l.quantity : 0);
  }, 0);
}

function lineChain(row: SheetRow, rows: readonly SheetRow[]): SheetRow[] {
  const chain: SheetRow[] = [];
  for (let at: SheetRow | undefined = row; at && !chain.includes(at) && chain.length < 6; ) {
    chain.unshift(at);
    const up: string | undefined = at.values.up?.trim();
    at = up ? rows.find((r) => r.values.name?.trim() === up) : undefined;
  }
  return chain;
}
function lineInput(row: SheetRow): LineInput {
  const v = (key: string) => sheetNumber(row.values[key]);
  const [lengthM, section, protective] = [v("length"), v("section"), v("pe")];
  if (!lengthM || !section || !protective) throw new Error("line is not complete");
  return { lengthM, section, protective, parallel: v("parallel") ?? 1 };
}

const kva = opts("250", "400", "500", "630", "800", "1000", "1250", "1600", "2000");
const icu = opts("6", "10", "15", "25", "36", "42", "50", "65", "70", "100");
const cable = opts("1.5", "2.5", "4", "6", "10", "16", "25", "35", "50", "70", "95", "120", "150", "185", "240", "300");
const insulation = [
  { value: "90", label: "90°C (XLPE)" },
  { value: "70", label: "70°C (PVC)" },
];
/** Making capacity as a multiple of the breaking capacity (IEC 60947-2). */
const makingFactor = (ka: number) => (ka <= 6 ? 1.5 : ka <= 10 ? 1.7 : ka <= 20 ? 2 : ka <= 50 ? 2.1 : 2.2);

const OPENING: SheetDef[] = [
  {
    id: "brief",
    unit: "opening",
    title: "הצעת הפרויקט ונתוני הפתיחה",
    item: "הצעה",
    single: true,
    fields: [
      { key: "title", label: "שם הפרויקט", kind: "text" },
      { key: "place", label: "המתקן: מה הוא עושה, איפה הוא, וכמה אנשים עובדים בו", kind: "long" },
      num("area", "השטח הבנוי", "m²"),
      { key: "supply", label: "סוג ההזנה", kind: "select", options: opts("מתח נמוך, מחברת החשמל", "מתח גבוה, שנאי פרטי", "עוד לא ידוע") },
      num("power", "הספק משוער", "kW", { hint: "הערכה ראשונה. יחידה 1 תחליף אותה." }),
      { key: "scope", label: "מה כלול בפרויקט", kind: "long" },
      { key: "out", label: "מה לא כלול", kind: "long" },
      { key: "special", label: "מה מיוחד במתקן: צרכנים חיוניים, אזורים רטובים, מנועים גדולים", kind: "long" },
      { key: "sources", label: "מאיפה הנתונים: לקוח, תוכנית, סיור, קטלוגים", kind: "long" },
    ],
    example: [
      {
        title: "מערכת כוח ומאור למפעל מזון עם חדרי קירור",
        place: "מפעל לייצור ואריזה של מזון קפוא, באזור תעשייה. אולם ייצור, חדר קירור, מקפיא, משרדים בשתי קומות ובית משאבות נפרד. 60 עובדים במשמרת.",
        area: "4300",
        supply: "מתח גבוה, שנאי פרטי",
        power: "600",
        scope: "טבלת עומסים, תאורה, מתנעים, שנאי, לוח ראשי, כבלים והגנות, הארקות, קבלים, חדר השנאי, ובקרה לבית המשאבות.",
        out: "גילוי אש, תקשורת, מתקן סולארי ותכנון תהליך הקירור.",
        special: "קירור שלא עוצר, מטחנה עם התנעה כבדה, מיזוג על גג חשוף לשמש, ובית משאבות במרחק 180 מטר.",
        sources: "תוכנית אדריכלית, רשימת ציוד מהלקוח, נתוני מתכנן הקירור וקטלוגים של יצרנים.",
      },
    ],
  },
  {
    id: "plan",
    unit: "opening",
    title: "רשימת התוצרים ולוח הזמנים",
    item: "תוצר",
    fields: [
      name("התוצר"),
      { key: "date", label: "תאריך יעד", kind: "text", hint: "למשל 15.3" },
      { key: "missing", label: "איזה נתון חסר", kind: "text", optional: true },
      { key: "from", label: "ממי מקבלים אותו", kind: "text", optional: true },
      { key: "status", label: "מצב", kind: "select", options: opts("עוד לא התחיל", "בעבודה", "מוכן", "אושר על ידי המנחה"), initial: "עוד לא התחיל" },
    ],
    suggest: () => ["הצעת הפרויקט", "טבלת עומסים", "תכנון תאורה", "טבלת מנועים ומתנעים", "בחירת השנאי", "תרשים חד־קווי", "זרמי קצר", "טבלת כבלים והגנות", "לוח ראשי ופסי צבירה", "הארקות והגנה מפני חשמול", "סלקטיביות", "סוללת קבלים", "חדר השנאי", "בקרה", "ספר מוגמר ומצגת"].map((n) => ({ name: n })),
    suggestLabel: "הוספת התוצרים של הקורס",
    example: [
      { name: "טבלת עומסים", date: "שבוע 3", missing: "עומס המדחסים בשיא", from: "מתכנן הקירור", status: "בעבודה" },
      { name: "תכנון תאורה", date: "שבוע 4", missing: "גובה התקרה באולם", from: "האדריכל", status: "עוד לא התחיל" },
      { name: "בחירת השנאי", date: "שבוע 6", missing: "הספק הקצר של הרשת", from: "חברת החשמל", status: "עוד לא התחיל" },
      { name: "טבלת כבלים והגנות", date: "שבוע 9", missing: "תוואי הכבל לבית המשאבות", from: "סיור במתקן", status: "עוד לא התחיל" },
    ],
  },
];

const LIGHTING: SheetDef[] = [
  {
    id: "lighting",
    unit: "lighting",
    title: "חישוב התאורה",
    item: "חלל",
    fields: [
      name("החלל"),
      num("a", "אורך", "m"),
      num("b", "רוחב", "m"),
      num("h", "גובה הגוף מעל מישור העבודה", "m", { hint: "לא גובה התקרה" }),
      num("em", "עוצמת הארה נדרשת", "lx"),
      num("flux", "שטף של גוף אחד", "lm"),
      num("watts", "הספק של גוף אחד", "W"),
      num("uf", "מקדם ניצול UF", undefined, { max: 1.2 }),
      num("mf", "מקדם תחזוקה MF", undefined, { max: 1 }),
      num("nx", "גופים לאורך", undefined, { max: 200 }),
      num("ny", "גופים לרוחב", undefined, { max: 200 }),
      { key: "source", label: "מקור הדרישה והגוף שנבחר", kind: "text", note: true },
    ],
    evaluate: ({ n }) => {
      const area = n("a") * n("b");
      const count = n("nx") * n("ny");
      const lamp = { area, flux: n("flux"), utilisation: Math.min(1, n("uf")), maintenance: n("mf") };
      const lux = maintainedIlluminance({ ...lamp, count });
      const ratio = Math.max(n("a") / n("nx"), n("b") / n("ny")) / n("h");
      const watts = count * n("watts");
      return {
        outputs: [
          out("מקדם החדר k", roomIndex(n("a"), n("b"), n("h")), 2),
          out("גופים לפי החישוב", luminairesNeeded({ ...lamp, illuminance: n("em") }), 1),
          { label: "גופים בפריסה", value: String(count) },
          out("עוצמת ההארה", lux, 0, "lx"),
          out("מרווח חלקי גובה", ratio, 2),
          out("הספק", watts / 1000, 2, "kW"),
          out("הספק למטר רבוע", watts / area, 2, "W/m²"),
        ],
        checks: [
          check(Math.round(lux) >= n("em"), "עוצמת ההארה מספיקה", `חסרים ${f(n("em") - lux, 0)} lx`),
          check(ratio <= 1.5, "הגופים צפופים מספיק לאחידות", "המרווח גדול מ-1.5 פעמים הגובה. האור לא יהיה אחיד"),
        ],
      };
    },
    total: (rows, file) => {
      const kw = rows.reduce((s, r) => s + (Number(evaluateRow(sheetDef("lighting"), r, rows, file)?.outputs[5]?.value) || 0), 0);
      return [out("הספק המאור בכל החללים", kw, 2, "kW")];
    },
    example: [
      { name: "אולם ייצור", a: "50", b: "40", h: "6.15", em: "300", flux: "21000", watts: "150", uf: "0.8", mf: "0.75", nx: "8", ny: "6", source: "ת״י 12464 חלק 1; גוף LED תעשייתי, IP65" },
      { name: "חדר קירור", a: "40", b: "20", h: "8", em: "200", flux: "14000", watts: "100", uf: "0.6", mf: "0.8", nx: "6", ny: "4", source: "ת״י 12464 חלק 1; גוף LED, IP65" },
      { name: "מקפיא", a: "30", b: "20", h: "8", em: "150", flux: "14000", watts: "100", uf: "0.6", mf: "0.8", nx: "5", ny: "3", source: "ת״י 12464 חלק 1; גוף LED לטמפרטורה של ‎-25°C" },
      { name: "חדר מכונות הקירור", a: "15", b: "10", h: "4", em: "200", flux: "6000", watts: "45", uf: "0.65", mf: "0.8", nx: "5", ny: "2", source: "ת״י 12464 חלק 1; גוף LED אטום" },
      { name: "משרד טיפוסי", a: "8", b: "5", h: "1.95", em: "500", flux: "4000", watts: "30", uf: "0.7", mf: "0.8", nx: "3", ny: "3", source: "ת״י 12464 חלק 1; פנל LED, סינוור UGR עד 19" },
      { name: "חדר חשמל", a: "10", b: "6", h: "3", em: "200", flux: "6000", watts: "45", uf: "0.55", mf: "0.8", nx: "3", ny: "2", source: "ת״י 12464 חלק 1; גוף LED אטום" },
      { name: "בית משאבות", a: "8", b: "5", h: "2.7", em: "200", flux: "6000", watts: "45", uf: "0.5", mf: "0.8", nx: "2", ny: "2", source: "ת״י 12464 חלק 1; גוף LED אטום" },
    ],
  },
  {
    id: "emergency",
    unit: "lighting",
    title: "תאורת חירום",
    item: "מקום",
    fields: [
      name("המקום"),
      { key: "role", label: "התפקיד", kind: "select", options: opts("סימון יציאה", "הארת דרך מילוט", "מניעת בהלה בשטח פתוח", "עמדה מסוכנת", "ציוד חשמל וכיבוי") },
      num("count", "כמות", undefined, { max: 500 }),
      num("lux", "עוצמה מתוכננת", "lx"),
      num("hours", "זמן גיבוי", "h"),
      { key: "supply", label: "איך הגוף מוזן", kind: "select", options: opts("יחידה עצמאית עם מצבר", "מערכת מרכזית") },
      why("למה דווקא כאן"),
    ],
    evaluate: ({ n, t }) => {
      const need = { "הארת דרך מילוט": 1, "מניעת בהלה בשטח פתוח": 0.5, "עמדה מסוכנת": 15 }[t("role")];
      return {
        outputs: [],
        checks: [
          ...(need ? [check(n("lux") >= need, `לפחות ${need} lx`, `לפי הקריטריון שאימצנו צריך לפחות ${need} lx`)] : []),
          check(n("hours") >= 1, "גיבוי של שעה לפחות", "הגיבוי קצר משעה"),
        ],
      };
    },
    total: (rows) => [{ label: "גופי חירום", value: String(rows.reduce((s, r) => s + (sheetNumber(r.values.count) ?? 0), 0)) }],
    example: [
      { name: "ארבע היציאות מאולם הייצור", role: "סימון יציאה", count: "4", lux: "1", hours: "1", supply: "יחידה עצמאית עם מצבר", why: "כל דלת יציאה מסומנת, וגם שינוי כיוון בדרך אליה." },
      { name: "המעבר הראשי באולם", role: "הארת דרך מילוט", count: "4", lux: "1", hours: "1", supply: "יחידה עצמאית עם מצבר", why: "אורך המעבר 50 מטר, ומרווח של עד 21 מטר בין הגופים." },
      { name: "עמדת המטחנה", role: "עמדה מסוכנת", count: "1", lux: "30", hours: "1", supply: "יחידה עצמאית עם מצבר", why: "המטחנה ממשיכה להסתובב אחרי הפסקת חשמל. 10% מ-300 lx." },
      { name: "הלוח הראשי", role: "ציוד חשמל וכיבוי", count: "2", lux: "15", hours: "1", supply: "יחידה עצמאית עם מצבר", why: "כאן יעבדו כשהאור בכל המפעל כבוי." },
    ],
  },
];

/** Shortest trip time (s) of an overload class at 7.2 times the setting, from cold. */
const CLASS_MIN: Record<string, number> = { "10A": 2, "10": 4, "10E": 5, "20": 6, "20E": 10, "30": 9, "30E": 20 };
const START_LABELS = [
  { value: "dol", label: "ישירה" },
  { value: "star-delta", label: "כוכב־משולש" },
  { value: "soft", label: "מתנע רך" },
  { value: "vfd", label: "משנה תדר" },
];
const MOTORS: SheetDef = {
  id: "motors",
  unit: "motors",
  title: "טבלת המנועים והמתנעים",
  item: "מנוע",
  fields: [
    name("המנוע"),
    num("kw", "הספק על הציר", "kW"),
    num("eta", "נצילות", undefined, { max: 1, hint: "כשבר: 92.5% הוא 0.925" }),
    num("pf", "cos φ", undefined, { max: 1, hint: "מלוחית המנוע, בין 0 ל-1" }),
    { key: "method", label: "התנעה", kind: "select", options: START_LABELS },
    num("m", "זרם ההתנעה מהרשת", "·In", { hint: "במשנה תדר: 1", min: 0.5, max: 12 }),
    num("time", "זמן ההתנעה", "s"),
    { key: "cls", label: "דרגת הממסר", kind: "select", options: opts("10A", "10", "10E", "20", "20E", "30", "30E", "במשנה התדר") },
    num("thd", "עיוות הזרם THDi, במשנה תדר", "%", { optional: true, min: 0, max: 150 }),
    why("למה השיטה הזאת"),
  ],
  evaluate: ({ n, opt, t }) => {
    const row = loadRow({ quantity: 1, ratedPowerKw: n("kw"), efficiency: n("eta"), powerFactor: n("pf"), demandFactor: 1, phases: 3 });
    const vfd = t("method") === "vfd";
    const star = t("method") === "star-delta";
    const rated = vfd ? distortedCurrent(row.unitCurrent, (opt("thd") ?? 0) / 100) : row.unitCurrent;
    const start = rated * n("m");
    const outputs = [out("זרם נקוב", rated, 1, "A"), out("זרם התנעה", start, 0, "A"), out("הספק התנעה", threePhaseKva(start), 0, "kVA")];
    if (!vfd) outputs.push(out(star ? "כיול הממסר, בתוך המשולש" : "כיול הממסר", star ? rated / Math.sqrt(3) : rated, 1, "A"));
    const checks: SheetCheck[] = [];
    if (vfd) checks.push(check(t("cls") === "במשנה התדר", "ההגנה מפני עומס יתר במשנה התדר", "במשנה תדר ההגנה מפני עומס יתר היא בתוך הממיר. בחרו בדרגה: במשנה התדר"), check(n("m") <= 1.5, "הזרם מהרשת לא קופץ בהתנעה", "משנה תדר לא מושך זרם התנעה גבוה מהרשת. כתבו 1"));
    else {
      const lowest = CLASS_MIN[t("cls")];
      const multiple = star ? n("m") * Math.sqrt(3) : n("m");
      if (lowest === undefined) checks.push({ ok: false, text: "בחרו דרגה לממסר עומס היתר" });
      else if (multiple > 1.1) {
        const trip = lowest * overloadTimeRatio(multiple);
        outputs.push(out("הממסר לא יפעל לפני", trip, 1, "s"));
        checks.push(check(trip >= 1.25 * n("time"), "הממסר מחזיק את ההתנעה, עם מרווח של רבע", `הממסר עלול לפעול כבר אחרי ${f(trip, 1)} s, ונדרשות ${f(1.25 * n("time"), 1)} s לפחות. בחרו דרגה ארוכה יותר, או התנעה קצרה יותר`));
      }
    }
    return { outputs, checks };
  },
  suggest: (file) =>
    file.loads
      .filter((l) => l.kind !== "electric")
      .map((l) => ({
        name: l.name,
        kw: String(l.ratedPowerKw),
        eta: String(l.efficiency),
        pf: String(l.powerFactor),
        ...(l.kind === "vfd" ? { method: "vfd", m: "1", cls: "במשנה התדר" } : {}),
      })),
  suggestLabel: "הוספת המנועים מטבלת העומסים",
  example: [
    { name: "מדחס קירור K1", kw: "90", eta: "0.92", pf: "0.95", method: "vfd", m: "1", time: "20", cls: "במשנה התדר", thd: "40", why: "ויסות ההספק של הקירור לפי הצורך." },
    { name: "מדחס קירור K2", kw: "90", eta: "0.95", pf: "0.86", method: "soft", m: "3.5", time: "10", cls: "10", why: "הגבלת הזרם נחוצה לגנרטור של שלב ב׳, ומפחיתה מכה מכנית." },
    { name: "מפוח מעבה", kw: "5.5", eta: "0.895", pf: "0.8", method: "dol", m: "7", time: "2", cls: "10", why: "מנוע קטן והתנעה קצרה." },
    { name: "מדחס אוויר", kw: "37", eta: "0.94", pf: "0.85", method: "star-delta", m: "2.33", time: "8", cls: "10", why: "מתנע מובנה של היצרן. המדחס מותנע בלי עומס." },
    { name: "מטחנה", kw: "55", eta: "0.945", pf: "0.86", method: "soft", m: "4", time: "20", cls: "20E", why: "התנעה ארוכה של מסה גדולה. הזרם נשאר מוגבל עד המהירות המלאה." },
    { name: "מערבל", kw: "11", eta: "0.915", pf: "0.82", method: "dol", m: "7", time: "3", cls: "10", why: "מנוע קטן ביחס לשנאי." },
    { name: "משאבת הגברת לחץ", kw: "18.5", eta: "0.925", pf: "0.85", method: "dol", m: "7", time: "2", cls: "10", why: "התנעה קצרה. חיגור מונע ששתי המשאבות יתניעו יחד." },
  ],
};

const TRANSFORMER: SheetDef = {
  id: "transformer",
  unit: "transformer",
  title: "בחירת השנאי והערכת הקבלים",
  item: "שנאי",
  single: true,
  fields: [
    num("p", "הספק פעיל אחרי בו־זמניות", "kW"),
    num("pf", "גורם הספק תכנוני, לפני הקבלים", undefined, { max: 1 }),
    num("growth", "גידול עתידי", "%", { min: 0, max: 200 }),
    { key: "kva", label: "השנאי שנבחר, kVA", kind: "select", options: kva },
    num("uk", "מתח הקצר uk", "%", { max: 20 }),
    num("target", "גורם הספק רצוי", undefined, { max: 1 }),
    why("הנימוק לבחירה ולמקדם הגידול"),
  ],
  ask: { output: "עם הגידול", question: "כמה kVA צריך השנאי לשאת, כולל הגידול?", hint: "קודם S = P / cos φ, ואז מכפילים ב-1 ועוד אחוז הגידול.", tolerance: 0.02 },
  evaluate: ({ n, file }) => {
    const s = n("p") / n("pf");
    const future = s * (1 + n("growth") / 100);
    const demand = mainDemand(file);
    const rated = (n("kva") * 1000) / (Math.sqrt(3) * 400);
    return {
      outputs: [
        out("הספק מדומה היום", s, 1, "kVA"),
        out("עם הגידול", future, 0, "kVA"),
        out("העמסה היום", (s / n("kva")) * 100, 0, "%"),
        out("העמסה עם הגידול", (future / n("kva")) * 100, 0, "%"),
        out("זרם נקוב במתח נמוך", rated, 0, "A"),
        out("זרם קצר מהיר, In/uk", quickFaultKa(n("kva"), n("uk")), 1, "kA"),
        out("הערכת הקבלים", correctionKvar(n("p"), n("pf"), n("target")), 0, "kvar"),
      ],
      checks: [
        check(future <= n("kva"), "השנאי נושא גם את הגידול, בלי הקבלים", `עם הגידול נדרשים ${f(future, 0)} kVA. בחרו שנאי גדול יותר`),
        ...(demand ? [check(near(n("p"), demand.demandKw), "ההספק תואם לטבלת העומסים", `בטבלת העומסים שלכם ${f(demand.demandKw)} kW`)] : []),
      ],
    };
  },
  suggest: (file) => {
    const d = mainDemand(file);
    return d ? [{ p: f(d.demandKw) }] : [];
  },
  suggestLabel: "מילוי ההספק מטבלת העומסים",
  example: [{ p: "591.5", pf: "0.8", growth: "20", kva: "1000", uk: "6", target: "0.95", why: "קו אריזה שני מתוכנן בתוך חמש שנים. השנאי נבחר לפני שיפור גורם ההספק, כדי שיספיק גם כשסוללת הקבלים מושבתת." }],
};

const BUS = [
  { value: "E", label: "חיוניים" },
  { value: "N", label: "לא חיוניים" },
];
const SINGLE_LINE: SheetDef[] = [
  {
    id: "boards",
    unit: "single-line",
    title: "טבלת הלוחות",
    item: "לוח",
    fields: [
      name("הלוח", "אותו שם כמו בטבלת העומסים"),
      { key: "bus", label: "פסי צבירה", kind: "select", options: BUS },
      num("length", "אורך ההזנה", "m", { min: 0 }),
      { key: "route", label: "תוואי הכבל", kind: "text" },
      why("למה הלוח הזה חיוני, או לא"),
    ],
    evaluate: ({ t, file }) => {
      const panel = panelByName(file, t("name"));
      const s = panel && file.loads.some((l) => l.panel === panel.id) ? panelDemandOf(file, panel.id) : null;
      return {
        outputs: s ? [out("ביקוש", s.demandKw, 1, "kW"), out("זרם בהזנה", s.current, 0, "A")] : [],
        checks: [check(s !== null, "הלוח קיים בטבלת העומסים", "אין לוח בשם הזה, עם צרכנים, בטבלת העומסים")],
      };
    },
    suggest: (file) => feedPanels(file).map((p) => ({ name: p.name })),
    suggestLabel: "הוספת הלוחות מטבלת העומסים",
    total: (_rows, file) => {
      const e = essentialDemand(file);
      return e ? [out("על הפסים החיוניים", e.demandKw, 1, "kW"), out("הספק מדומה", e.apparentKva, 1, "kVA")] : [];
    },
    example: [
      { name: "מעגלים ישירים מהלוח הראשי", bus: "E", length: "0", route: "תעלה בחדר החשמל", why: "פיקוד, גילוי אש ותקשורת." },
      { name: "ל-1 קירור", bus: "E", length: "25", route: "סולם כבלים", why: "עצירת הקירור הורסת את המלאי." },
      { name: "ל-2 שירותים", bus: "N", length: "40", route: "סולם כבלים", why: "אוויר דחוס ושטיפה יכולים לחכות." },
      { name: "ל-3 קו ייצור", bus: "N", length: "60", route: "סולם כבלים וירידה בתעלה", why: "הייצור נעצר בהפסקת חשמל." },
      { name: "ל-4 גג", bus: "N", length: "55", route: "פיר, ותעלה חשופה לשמש", why: "מיזוג ופליטה." },
      { name: "ל-5 משרדים, קומת קרקע", bus: "N", length: "70", route: "סולם כבלים ותעלה", why: "משרדים." },
      { name: "ל-5.1 משרדים, קומה א'", bus: "N", length: "15", route: "תעלה, מלוח ל-5", why: "משרדים." },
      { name: "ל-6 מאור וכוח", bus: "E", length: "85", route: "סולם כבלים", why: "מאור האולם והמחסן." },
      { name: "ל-7 בית משאבות", bus: "E", length: "180", route: "קבור בצנרת", why: "אספקת מים לכל המפעל." },
    ],
  },
  {
    id: "essential",
    unit: "single-line",
    title: "בדיקת העומסים החיוניים מול הגיבוי",
    item: "בדיקה",
    single: true,
    fields: [
      num("kva", "הספק הגנרטור", "kVA"),
      num("pf", "גורם ההספק הנקוב שלו", undefined, { max: 1, initial: "0.8" }),
      num("shedKw", "מה מנתקים בעבודת גנרטור", "kW", { min: 0 }),
      num("shedKvar", "וההספק ההיגבי שלו", "kvar", { min: 0 }),
      num("limit", "גבול ההעמסה שקבעתם", "%", { max: 100 }),
      { key: "why", label: "מה מנותק, ולמה דווקא הוא", kind: "long" },
    ],
    evaluate: ({ n, file }) => {
      const e = essentialDemand(file);
      if (!e) return { outputs: [], checks: [{ ok: false, text: "סמנו קודם בטבלת הלוחות אילו לוחות חיוניים" }] };
      const p = e.demandKw - n("shedKw");
      const s = Math.hypot(p, e.demandKvar - n("shedKvar"));
      const kw = p / (n("kva") * n("pf"));
      return {
        outputs: [out("כל החיוניים", e.demandKw, 1, "kW"), out("כל החיוניים", e.apparentKva, 1, "kVA"), out("נשאר בעבודת גנרטור", p, 1, "kW"), out("נשאר בעבודת גנרטור", s, 1, "kVA"), out("מההספק הפעיל של הגנרטור", kw * 100, 0, "%"), out("מההספק המדומה שלו", (s / n("kva")) * 100, 0, "%")],
        checks: [check(kw * 100 <= n("limit"), "ההספק הפעיל בתוך הגבול", `ההספק הפעיל ${f(kw * 100, 0)}% מהגנרטור, מעל הגבול שקבעתם. נתקו עוד צרכנים, או הגדילו את הגנרטור`), check((s / n("kva")) * 100 <= n("limit"), "ההספק המדומה בתוך הגבול", `ההספק המדומה ${f((s / n("kva")) * 100, 0)}% מהגנרטור, מעל הגבול שקבעתם`)],
      };
    },
    example: [{ kva: "500", pf: "0.8", shedKw: "111.8", shedKvar: "56.6", limit: "80", why: "מדחס K3, גופי ההפשרה ומטעני המלגזות. שני מדחסים מחזיקים את הטמפרטורה, והשאר יכול לחכות." }],
  },
];

const FAULT: SheetDef = {
  id: "fault",
  unit: "short-circuit",
  title: "זרם הקצר בלוח הראשי",
  item: "חישוב",
  single: true,
  fields: [
    num("sk", "הספק הקצר של רשת המתח הגבוה", "MVA", { hint: "מחברת החשמל" }),
    { key: "kva", label: "השנאי, kVA", kind: "select", options: kva },
    num("uk", "מתח הקצר uk", "%", { max: 20 }),
    num("pk", "הפסדי העומס של השנאי", "kW"),
    num("motors", "סכום הזרמים הנקובים של המנועים", "A", { min: 0, hint: "מנועים שיכולים לעבוד יחד, בלי אלה שמוזנים ממשנה תדר" }),
    { key: "icu", label: "כושר הניתוק שנבחר ליציאות, kA", kind: "select", options: icu },
    { key: "why", label: "מקור הנתונים", kind: "long" },
  ],
  ask: { output: "תרומת השנאי", question: "מה תרומת השנאי לזרם הקצר, ב-kA?", hint: "ZT = uk · 400² / S, ו-ZQ = 1.1 · 400² / Sk. מחברים אותן, ואז Ik = 1.1 · 400 / (1.732 · Z). החיבור הפשוט קרוב מספיק.", tolerance: 0.05 },
  evaluate: ({ n, file }) => {
    const m = mainBoardFault({ faultLevelMva: n("sk"), ratedKva: n("kva"), ukPercent: n("uk"), loadLossKw: n("pk"), motorCurrent: n("motors") });
    const chosen = sheetValue(file, "transformer", "kva");
    const making = n("icu") * makingFactor(n("icu"));
    return {
      outputs: [
        out("עכבת הרשת", Math.hypot(m.network.r, m.network.x) * 1000, 3, "mΩ"),
        out("עכבת השנאי", Math.hypot(m.transformer.r, m.transformer.x) * 1000, 2, "mΩ"),
        out("תרומת השנאי", m.transformerKa, 1, "kA"),
        out("תרומת המנועים", m.motorKa, 1, "kA"),
        out("זרם הקצר הכולל", m.totalKa, 1, "kA"),
        out("זרם השיא", m.peakKa, 1, "kA"),
        out("לשם השוואה, In/uk", quickFaultKa(n("kva"), n("uk")), 1, "kA"),
      ],
      checks: [
        check(n("icu") >= m.totalKa, "כושר הניתוק גדול מזרם הקצר", `כושר הניתוק ${n("icu")} kA קטן מזרם הקצר, ${f(m.totalKa)} kA. בחרו את הדרגה הבאה`),
        check(making >= m.peakKa, "כושר הסגירה מספיק לזרם השיא", `כושר הסגירה ${f(making)} kA קטן מזרם השיא, ${f(m.peakKa)} kA`),
        ...(chosen ? [check(chosen === n("kva"), "אותו שנאי כמו ביחידה 4", `ביחידה 4 בחרתם ${chosen} kVA`)] : []),
      ],
    };
  },
  suggest: (file) => {
    const v: Record<string, string> = {};
    const [size, uk] = [sheetRows(file, "transformer")[0]?.values.kva, sheetRows(file, "transformer")[0]?.values.uk];
    if (size) v.kva = size;
    if (uk) v.uk = uk;
    const motors = motorCurrentOf(file);
    if (motors > 0) v.motors = f(motors, 0);
    return Object.keys(v).length > 0 ? [v] : [];
  },
  suggestLabel: "מילוי השנאי והמנועים מהתיק",
  example: [{ sk: "500", kva: "1000", uk: "6", pk: "9", motors: "1033", icu: "36", why: "הספק הקצר: הנחה עד לקבלת הנתון מחברת החשמל. הפסדי השנאי: ערך טיפוסי לשנאי יבש. המנועים: אלה שעובדים יחד, כולל יחידות המיזוג שעל הגג." }],
};

const LINES: SheetDef = {
  id: "lines",
  unit: "circuit-card",
  title: "קצר ולולאת תקלה בסוף כל קו",
  item: "קו",
  fields: [
    name("הקו"),
    { key: "up", label: "מוזן מ", kind: "row", optional: true, hint: "ריק: ישירות מהלוח הראשי" },
    num("length", "אורך", "m"),
    { key: "section", label: "חתך מוליך המופע, mm²", kind: "select", options: cable },
    num("parallel", "כבלים במקביל", undefined, { initial: "1", max: 8 }),
    { key: "pe", label: "חתך מוליך ההארקה, mm²", kind: "select", options: cable },
    { key: "ins", label: "בידוד", kind: "select", options: insulation, initial: "90" },
    num("im", "זרם ההפעלה המגנטית", "A", { hint: "במא״ז C: פי 10 מהזרם הנקוב" }),
    { key: "tol", label: "סוג המבטח", kind: "select", options: [{ value: "20", label: "מפסק מתכוונן, סטייה 20%" }, { value: "0", label: "מא״ז, לפי הגבול העליון" }] },
    num("let", "אנרגיה שהמבטח מעביר", "·10⁶ A²s", { optional: true, hint: "מעקומת היצרן, לכבלים דקים ליד הלוח" }),
  ],
  evaluate: ({ n, opt, row, rows, file }) => {
    const source = sourceOf(file);
    if (!source) return { outputs: [], checks: [{ ok: false, text: "מלאו קודם את גיליון זרם הקצר של יחידה 6" }] };
    const chain = lineChain(row, rows).map(lineInput);
    const main = mainBoardFault(source);
    const start = chain.length > 1 ? lineEndMaxKa(main.source, chain.slice(0, -1)) : (C_MAX * 400) / (Math.sqrt(3) * Math.hypot(main.source.r, main.source.x)) / 1000;
    const min = lineEndMin(loopSource(source), chain, n("ins"));
    const trip = certainTrip(n("im"), min.current, n("tol") / 100);
    const energy = withstandEnergy(n("section") * n("parallel"), n("ins") === 90 ? 90 : 70);
    const through = opt("let");
    // Without a curve: a breaker that opens in 20 ms and lets the whole current through.
    const heat = through === null ? (start * 1000) ** 2 * 0.02 : through * 1e6;
    return {
      outputs: [
        out("קצר מרבי בתחילת הקו", start, 1, "kA"),
        out("קצר מרבי בסוף הקו", lineEndMaxKa(main.source, chain), 1, "kA"),
        out("עכבת לולאת התקלה", min.loop * 1000, 0, "mΩ"),
        out("זרם התקלה המזערי", min.current, 0, "A"),
        out("נדרש לניתוק מיידי ודאי", trip.needed, 0, "A"),
        out("הכבל סופג", energy / 1e6, energy < 1e7 ? 2 : 0, "·10⁶ A²s"),
      ],
      checks: [
        check(trip.certain, "ניתוק מיידי ודאי בסוף הקו", `זרם התקלה ${f(min.current, 0)} A, ונדרשים ${f(trip.needed, 0)} A. הנמיכו את ההפעלה המגנטית, הגדילו חתך, או הוסיפו מפסק מגן`),
        check(energy >= heat, "הכבל עומד בחום הקצר בתחילת הקו", through === null ? "בלי הגבלת זרם הכבל לא עומד בקצר בתחילת הקו. הוסיפו את האנרגיה מעקומת היצרן" : "האנרגיה שהמבטח מעביר גדולה ממה שהכבל סופג"),
      ],
    };
  },
  suggest: (file) => [
    ...Object.values(file.circuits).map((c) => ({ name: c.name, length: String(c.lengthM), section: String(c.section), ins: String(c.insulation) })),
  ],
  suggestLabel: "הוספת הקווים מכרטיסי המעגל",
  example: [
    { name: "הזנה לל-1", length: "25", section: "150", parallel: "2", pe: "150", ins: "90", im: "2835", tol: "20" },
    { name: "הזנה לל-2", length: "40", section: "70", parallel: "1", pe: "35", ins: "90", im: "1600", tol: "20" },
    { name: "הזנה לל-3", length: "60", section: "120", parallel: "1", pe: "70", ins: "90", im: "2500", tol: "20" },
    { name: "הזנה לל-4", length: "55", section: "70", parallel: "1", pe: "35", ins: "90", im: "1500", tol: "20" },
    { name: "הזנה לל-5", length: "70", section: "25", parallel: "1", pe: "16", ins: "90", im: "800", tol: "20", let: "0.5" },
    { name: "הזנה לל-6", length: "85", section: "50", parallel: "1", pe: "25", ins: "90", im: "1250", tol: "20" },
    { name: "הזנה לל-7", length: "180", section: "50", parallel: "1", pe: "25", ins: "90", im: "640", tol: "20" },
    { name: "תאורת השביל", up: "הזנה לל-6", length: "110", section: "6", parallel: "1", pe: "6", ins: "90", im: "160", tol: "0", let: "0.05" },
    { name: "פיקוד ליד הלוח הראשי", length: "8", section: "6", parallel: "1", pe: "6", ins: "90", im: "160", tol: "0", let: "0.5" },
  ],
};

const SWITCHGEAR: SheetDef[] = [
  {
    id: "switchgear",
    unit: "switchgear",
    title: "טבלת ציוד המיתוג",
    item: "מפסק",
    fields: [
      name("המפסק ומה הוא מזין"),
      { key: "type", label: "סוג", kind: "select", options: opts("מפסק אוויר", "מפסק יצוק", "מא״ז", "מפסק עומס", "נתיכים") },
      num("frame", "זרם נקוב של הגוף", "A"),
      num("set", "כיול העומס", "A", { hint: "במפסק עומס: סכום הכיולים שאחריו" }),
      num("ik", "זרם הקצר במקום ההתקנה", "kA"),
      { key: "icu", label: "כושר ניתוק, kA", kind: "select", options: icu, hint: "במפסק עומס: הזרם שהוא נושא שנייה אחת, Icw" },
      { key: "why", label: "הערה: נתוני יצרן, תיאום", kind: "text", optional: true },
    ],
    evaluate: ({ n, t, file }) => {
      const source = sourceOf(file);
      const top = source ? mainBoardFault(source).totalKa : null;
      return {
        outputs: [out("מרווח בכושר הניתוק", (n("icu") / n("ik") - 1) * 100, 0, "%")],
        checks: [
          check(n("icu") >= n("ik"), "כושר הניתוק מספיק", `כושר הניתוק ${n("icu")} kA קטן מזרם הקצר, ${n("ik")} kA`),
          check(n("set") <= n("frame"), "הכיול בתוך תחום המפסק", "הכיול גדול מהזרם הנקוב של המפסק"),
          ...(top !== null && t("type") !== "מפסק אוויר" ? [check(n("ik") <= top * 1.02, "זרם הקצר לא גדול מזה שבלוח הראשי", `בלוח הראשי חישבתם ${f(top)} kA`)] : []),
        ],
      };
    },
    example: [
      { name: "Q1, מפסק ראשי", type: "מפסק אוויר", frame: "1600", set: "1440", ik: "25.3", icu: "42", why: "דרך Q1 עובר רק זרם השנאי. השהיה 0.2 שנייה." },
      { name: "Q3, מצמד לפסים החיוניים", type: "מפסק עומס", frame: "1000", set: "813", ik: "30.5", icu: "36", why: "בלי הגנה משלו. סכום הכיולים שאחריו 813 A. Icm לפחות 68.4 kA." },
      { name: "הזנה לל-1", type: "מפסק יצוק", frame: "630", set: "567", ik: "30.5", icu: "36", why: "מחזיק את התנעת K2." },
      { name: "הזנה לל-2", type: "מפסק יצוק", frame: "160", set: "160", ik: "30.5", icu: "36" },
      { name: "הזנה לל-3", type: "מפסק יצוק", frame: "250", set: "250", ik: "30.5", icu: "36" },
      { name: "הזנה לל-4", type: "מפסק יצוק", frame: "160", set: "150", ik: "30.5", icu: "36" },
      { name: "הזנה לל-5", type: "מפסק יצוק", frame: "100", set: "80", ik: "30.5", icu: "36" },
      { name: "הזנה לל-6", type: "מפסק יצוק", frame: "160", set: "125", ik: "30.5", icu: "36" },
      { name: "הזנה לל-7", type: "מפסק יצוק", frame: "250", set: "80", ik: "30.5", icu: "36", why: "יחידת הגנה אלקטרונית: 640 A, השהיה 0.1 שנייה." },
      { name: "מעגל ישיר: פיקוד וגילוי אש", type: "מפסק יצוק", frame: "100", set: "16", ik: "30.5", icu: "36", why: "מפסק מגביל זרם." },
      { name: "מעגל ישיר: תקשורת", type: "מפסק יצוק", frame: "100", set: "25", ik: "30.5", icu: "36", why: "מפסק מגביל זרם." },
      { name: "סוללת הקבלים", type: "מפסק יצוק", frame: "630", set: "520", ik: "30.5", icu: "36", why: "לפחות 1.43 פעמים זרם הקבלים." },
    ],
  },
  {
    id: "busbar",
    unit: "switchgear",
    title: "פסי הצבירה",
    item: "חישוב",
    single: true,
    fields: [
      num("w", "רוחב פס", "mm"),
      num("t", "עובי פס", "mm"),
      { key: "bars", label: "פסים למופע", kind: "select", options: opts("1", "2") },
      num("a", "מרחק בין המופעים", "mm", { hint: "ממרכז פס למרכז פס" }),
      num("l", "מרחק בין המבודדים", "m", { max: 2, hint: "במטרים: 500 מ״מ הם 0.5" }),
      num("rated", "הזרם שהפסים נושאים, לפי היצרן", "A"),
      num("main", "הזרם הנקוב של המפסק הראשי", "A"),
      num("ip", "זרם השיא", "kA"),
      num("icw", "זרם קצר לזמן קצוב, Icw", "kA"),
      num("s", "משך", "s", { max: 5 }),
      num("limit", "מאמץ מותר בנחושת", "MPa", { hint: "מנתוני היצרן" }),
    ],
    evaluate: ({ n }) => {
      const b = busbarCheck({ width: n("w"), thickness: n("t"), bars: n("bars") === 2 ? 2 : 1, spacing: n("a"), supports: n("l"), peakKa: n("ip"), shortTimeKa: n("icw"), seconds: n("s") });
      return {
        outputs: [out("הכוח בין המופעים", b.force, 0, "N"), out("המאמץ בפס", b.stress, 0, "MPa"), out("תדר עצמי", b.frequency, 0, "Hz"), out("חתך נדרש לחום הקצר", b.minSection, 0, "mm²"), out("החתך שיש", b.section, 0, "mm²")],
        checks: [
          check(n("rated") >= n("main"), "הפסים נושאים את הזרם הנקוב", `הפסים נושאים ${f(n("rated"), 0)} A, והמפסק הראשי ${f(n("main"), 0)} A`),
          check(b.stress <= n("limit"), "המאמץ מותר", `המאמץ ${f(b.stress, 0)} MPa, מעל ${f(n("limit"), 0)} MPa. קרבו את המבודדים, או בחרו פס רחב יותר`),
          check(!nearResonance(b.frequency), "התדר העצמי רחוק מ-100 Hz", "התדר העצמי קרוב ל-100 Hz, פי שניים מתדר הרשת. שנו את המרחק בין המבודדים"),
          check(b.section >= b.minSection, "החתך עומד בחום הקצר", `נדרשים ${f(b.minSection, 0)} mm², ויש ${f(b.section, 0)} mm²`),
        ],
      };
    },
    suggest: (file) => {
      const source = sourceOf(file);
      return source ? [{ ip: f(mainBoardFault(source).peakKa) }] : [];
    },
    suggestLabel: "מילוי זרם השיא מיחידה 6",
    example: [{ w: "60", t: "10", bars: "2", a: "100", l: "0.5", rated: "1720", main: "1600", ip: "68.4", icw: "36", s: "1", limit: "250" }],
  },
  {
    id: "boq",
    unit: "switchgear",
    title: "כתב הכמויות של הלוח הראשי",
    item: "סעיף",
    fields: [
      name("הפריט"),
      { key: "spec", label: "מפרט: זרם, קטבים, כושר ניתוק, הגנה", kind: "long" },
      num("qty", "כמות"),
      { key: "unit", label: "יחידה", kind: "select", options: opts("יח׳", "קומפלט", "מטר", "סט"), initial: "יח׳" },
      { key: "from", label: "מאיפה הגיע", kind: "select", options: opts("יחידה 8", "יחידה 9", "יחידה 10", "יחידה 11", "יחידה 12", "יחידה 13"), initial: "יחידה 8" },
    ],
    total: (rows) => [{ label: "סעיפים", value: String(rows.length) }],
    example: [
      { name: "מפסק ראשי Q1", spec: "מפסק אוויר 1600 A, 3 קטבים, 42 kA, יחידת הגנה עם השהיה", qty: "1", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק עומס Q3", spec: "1000 A, 3 קטבים, Icw 36 kA לשנייה, Icm 68.4 kA לפחות", qty: "1", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק יצוק 630 A", spec: "3 קטבים, 36 kA, הגנה אלקטרונית: ל-1 וסוללת הקבלים", qty: "2", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק יצוק 250 A", spec: "3 קטבים, 36 kA, הגנה אלקטרונית: ל-3 ול-7", qty: "2", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק יצוק 160 A", spec: "3 קטבים, 36 kA, הגנה תרמית־מגנטית מתכווננת: ל-2, ל-4, ל-6", qty: "3", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק יצוק 100 A", spec: "3 קטבים, 36 kA, הגנה תרמית־מגנטית מתכווננת: ל-5", qty: "1", unit: "יח׳", from: "יחידה 8" },
      { name: "מפסק מגביל זרם למעגלים הישירים", spec: "גוף 100 A, 36 kA, כיול 16 A ו-25 A", qty: "2", unit: "יח׳", from: "יחידה 8" },
      { name: "פסי צבירה", spec: "נחושת 2×60×10 למופע, מבודדים כל 0.5 מטר, חוצץ בין פסי המופע באמצע כל מרחק, 36 kA לשנייה", qty: "1", unit: "קומפלט", from: "יחידה 8" },
      { name: "מגן מתחי יתר", spec: "דרגה 2, ארבעה מודולים, Uc 275 V, Up 1.5 kV, עם הגנה מקדימה", qty: "1", unit: "קומפלט", from: "יחידה 9" },
      { name: "סוללת קבלים אוטומטית", spec: "250 kvar ב-400 V, חמישה מגענים, משנקים 7%", qty: "1", unit: "קומפלט", from: "יחידה 11" },
    ],
  },
];

const EARTHING: SheetDef[] = [
  {
    id: "shock",
    unit: "earthing",
    title: "הגנה מפני חשמול, לוח אחרי לוח",
    item: "לוח",
    fields: [
      name("הלוח"),
      { key: "method", label: "שיטת ההגנה", kind: "select", options: opts("TN-S", "TN-C-S", "TT", "IT") },
      { key: "line", label: "הקו שמזין אותו, בשם שלו ביחידה 7", kind: "text", optional: true },
      { key: "rcd", label: "מפסקי מגן במעגלים הסופיים", kind: "select", options: opts("30 mA, סוג A", "30 mA, סוג B", "300 mA", "אין") },
      { key: "where", label: "על אילו מעגלים", kind: "text", note: true },
      { key: "bond", label: "השוואת פוטנציאלים", kind: "text", note: true },
      why("הנימוק: דרישת תקנה, או החלטת תכנון"),
    ],
    evaluate: ({ t, file }) => {
      if (!t("line")) return { outputs: [], checks: [] };
      const lines = sheetRows(file, "lines");
      const line = lines.find((r) => r.values.name?.trim() === t("line"));
      const result = line && evaluateRow(LINES, line, lines, file);
      if (!result) return { outputs: [], checks: [{ ok: false, text: "אין קו מלא בשם הזה בגיליון של יחידה 7" }] };
      return { outputs: result.outputs.filter((o) => ["עכבת לולאת התקלה", "זרם התקלה המזערי"].includes(o.label)), checks: result.checks.slice(0, 1) };
    },
    suggest: (file) => feedPanels(file).map((p) => ({ name: p.name })),
    suggestLabel: "הוספת הלוחות מטבלת העומסים",
    example: [
      { name: "ל-1 קירור", method: "TN-S", line: "הזנה לל-1", rcd: "אין", where: "אין מעגלי בתי תקע", bond: "צנרת הקירור וקונסטרוקציה", why: "K1 מוזן ממשנה תדר. ההגנה היא ניתוק בלולאת התקלה." },
      { name: "ל-5 משרדים, קומת קרקע", method: "TN-S", line: "הזנה לל-5", rcd: "30 mA, סוג A", where: "בתי תקע עד 32 A", bond: "צנרת מים", why: "החלטת תכנון: ציוד נייד בידי עובדים." },
      { name: "ל-6 מאור וכוח", method: "TN-S", line: "הזנה לל-6", rcd: "30 mA, סוג A", where: "בתי תקע ותאורת חוץ", bond: "קונסטרוקציה", why: "החלטת תכנון. תאורת החירום בלי מפסק מגן." },
      { name: "ל-7 בית משאבות", method: "TN-S", line: "הזנה לל-7", rcd: "30 mA, סוג A", where: "בתי תקע בלבד", bond: "הארקת יסוד מקומית, צנרת ומשאבות", why: "החלטת תכנון: ציוד נייד ורצפה רטובה." },
    ],
  },
  {
    id: "surge",
    unit: "earthing",
    title: "הגנה מפני מתחי יתר",
    item: "לוח",
    fields: [
      name("הלוח שבו המגן"),
      { key: "type", label: "דרגת המגן", kind: "select", options: opts("דרגה 1+2", "דרגה 2", "דרגה 3") },
      num("up", "רמת ההגנה Up", "kV", { max: 6 }),
      num("lead", "אורך המוליכים של המגן, הלוך וחזור יחד", "m", { max: 10 }),
      num("dist", "מרחק עד הציוד המוגן", "m"),
      { key: "withstand", label: "מתח ההלם שהציוד עומד בו, kV", kind: "select", options: opts("1.5", "2.5", "4", "6") },
      why("הנימוק והתיאום עם ההגנה המקדימה"),
    ],
    evaluate: ({ n }) => {
      const level = surgeLevel(n("up"), n("lead"));
      const far = n("dist") > 10 ? 2 * level : level;
      return {
        outputs: [out("המתח בלוח", level, 2, "kV"), out("המתח בציוד, במקרה הגרוע", far, 2, "kV")],
        checks: [check(far <= n("withstand"), "הציוד מוגן", n("dist") > 10 ? "הציוד רחוק מדי מהמגן. הוסיפו מגן קרוב אליו" : "המתח בלוח גבוה מדי. קצרו את המוליכים או בחרו Up נמוך יותר")],
      };
    },
    suggest: (file) => feedPanels(file).map((p) => ({ name: p.name })),
    suggestLabel: "הוספת הלוחות מטבלת העומסים",
    example: [
      { name: "הלוח הראשי", type: "דרגה 2", up: "1.5", lead: "0.5", dist: "5", withstand: "4", why: "אין במפעל הגנת ברק חיצונית. אם תותקן, נדרש מגן דרגה 1+2." },
      { name: "ל-7 בית משאבות", type: "דרגה 2", up: "1.5", lead: "0.5", dist: "3", withstand: "2.5", why: "הבקר ומשדר הלחץ במרחק 180 מטר מהמגן שבלוח הראשי." },
      { name: "ל-1 קירור", type: "דרגה 2", up: "1.5", lead: "0.5", dist: "8", withstand: "2.5", why: "אלקטרוניקה של משנה התדר ובקר הקירור." },
    ],
  },
];

const SELECTIVITY: SheetDef = {
  id: "selectivity",
  unit: "selectivity",
  title: "טבלת הסלקטיביות",
  item: "זוג",
  fields: [
    name("הזוג: עליון ותחתון"),
    num("up", "כיול הקצר של העליון, Isd", "A"),
    num("delay", "ההשהיה שלו", "s", { min: 0, max: 5 }),
    num("ii", "הפעלה מיידית של העליון, Ii", "A", { optional: true, hint: "ריק: מבוטלת" }),
    num("down", "ההפעלה המגנטית של התחתון", "A"),
    num("clear", "זמן הניתוק הכולל של התחתון", "s", { max: 5 }),
    num("ik", "זרם הקצר המרבי במקום המפסק התחתון", "A"),
    { key: "why", label: "מקור: טבלת יצרן, עקומות", kind: "text", note: true },
  ],
  evaluate: ({ n, opt }) => {
    const ik = n("ik");
    const byCurrent = n("down") * 1.2 < n("up") * 0.8;
    const byTime = n("delay") > n("clear");
    const instant = opt("ii");
    // With a delay the upper breaker waits up to its instantaneous release; without one, only up to its own setting.
    const limit = byTime ? (instant === null ? Infinity : instant * 0.8) : byCurrent ? n("up") * 0.8 : 0;
    const full = limit >= ik;
    return {
      outputs: [{ label: "הסלקטיביות", value: full ? "מלאה" : limit > 0 ? "חלקית" : "אין" }, ...(limit > 0 && Number.isFinite(limit) ? [out("עד זרם של", limit, 0, "A")] : [])],
      checks: [check(limit > 0, full ? "רק המפסק התחתון נפתח" : "סלקטיביות חלקית: מעל הגבול שניהם עלולים להיפתח", "שני המפסקים עלולים להיפתח יחד")],
    };
  },
  example: [
    { name: "Q1 מעל המפסק של ל-1", up: "5760", delay: "0.2", down: "2835", clear: "0.16", ik: "30500", why: "Ii של Q1 מבוטל. לאשר בטבלת היצרן." },
    { name: "Q1 מעל המפסק של ל-7", up: "5760", delay: "0.2", down: "640", clear: "0.16", ik: "30500", why: "Ii של Q1 מבוטל. לאשר בטבלת היצרן." },
    { name: "המפסק של ל-7 מעל מפסק המשאבה", up: "640", delay: "0.1", ii: "3200", down: "520", clear: "0.02", ik: "3700", why: "ההשהיה של 0.1 שנייה היא שמפרידה ביניהם." },
  ],
};

const CAPACITORS: SheetDef[] = [
  {
    id: "capacitors",
    unit: "power-factor",
    title: "סוללת הקבלים",
    item: "חישוב",
    single: true,
    fields: [
      num("p", "הספק פעיל", "kW"),
      num("pf1", "גורם ההספק לפני", undefined, { max: 1 }),
      num("pf2", "גורם ההספק הרצוי", undefined, { max: 1 }),
      num("qc", "הסוללה שנבחרה", "kvar"),
      num("step", "הדרגה הקטנה ביותר", "kvar"),
      num("sk", "הספק הקצר בלוח הראשי", "MVA", { hint: "בלי המנועים" }),
      { key: "detuned", label: "משנקים", kind: "select", options: opts("בלי", "7%", "14%") },
      num("sw", "הזרם הנקוב של המפסק והמגען", "A"),
      why("הנימוק לדרגות ולמשנקים"),
    ],
    ask: { output: "הספק היגבי נדרש", question: "כמה kvar נדרשים?", hint: "Q = P · (tan φ1 - tan φ2). את הזווית מוצאים מגורם ההספק.", tolerance: 0.03 },
    evaluate: ({ n, t, file }) => {
      const current = capacitorCurrent(n("qc"));
      const lowest = resonanceOrder(n("sk"), n("qc"));
      const highest = resonanceOrder(n("sk"), n("step"));
      const harmonics = file.loads.some((l) => l.kind === "vfd");
      const hit = [5, 7, 11, 13].filter((h) => h >= lowest * 0.9 && h <= highest * 1.1);
      return {
        outputs: [out("הספק היגבי נדרש", correctionKvar(n("p"), n("pf1"), n("pf2")), 0, "kvar"), out("זרם הסוללה", current, 0, "A"), out("נדרש מהמפסק, פי 1.43", current * 1.43, 0, "A"), out("תהודה, כל הדרגות", lowest, 1), out("תהודה, הדרגה הראשונה", highest, 1)],
        checks: [
          check(n("qc") >= correctionKvar(n("p"), n("pf1"), n("pf2")) * 0.98, "הסוללה מספיקה", "הסוללה קטנה מהנדרש"),
          check(n("sw") >= current * 1.43, "המפסק מתאים לזרם הקבלים", "המפסק והמגען קטנים מ-1.43 פעמים זרם הקבלים"),
          check(t("detuned") !== "בלי" || hit.length === 0 || !harmonics, t("detuned") === "בלי" ? "אין מקור הרמוניות גדול בטבלת העומסים" : "המשנקים מזיזים את התהודה אל מתחת להרמוניה החמישית", `יש משנה תדר במתקן, ובמעבר בין הדרגות התהודה מגיעה להרמוניה ${hit.join(", ")}. שקלו משנקים`),
        ],
      };
    },
    suggest: (file) => {
      const d = mainDemand(file);
      const pf = sheetRows(file, "transformer")[0]?.values;
      return d ? [{ p: f(d.demandKw), ...(pf?.pf ? { pf1: pf.pf } : {}), ...(pf?.target ? { pf2: pf.target } : {}) }] : [];
    },
    suggestLabel: "מילוי הנתונים מהתיק",
    example: [{ p: "591.5", pf1: "0.8", pf2: "0.95", qc: "250", step: "25", sk: "16.1", detuned: "7%", sw: "630", why: "בלילה פועל רק הקירור, ולכן נדרשות דרגות קטנות. משנה התדר של K1 מזרים הרמוניות, ולכן משנקים." }],
  },
  {
    id: "steps",
    unit: "power-factor",
    title: "הדרגות ונגדי הפריקה",
    item: "דרגה",
    fields: [name("הדרגה"), num("kvar", "הספק", "kvar"), num("contactor", "זרם המגען לקבלים", "A"), num("ohm", "נגד הפריקה, לענף", "kΩ")],
    evaluate: ({ n }) => {
      const r = dischargeResistor(n("kvar"));
      const current = capacitorCurrent(n("kvar"));
      return {
        outputs: [out("זרם", current, 1, "A"), out("פי 1.43", current * 1.43, 1, "A"), out("קיבול לענף במשולש", r.microfarads, 1, "µF"), out("נגד מרבי", r.ohms / 1000, 1, "kΩ")],
        checks: [check(n("contactor") >= current * 1.43, "המגען מספיק", "המגען קטן מדי"), check(n("ohm") * 1000 <= r.ohms, "הקבל נפרק ל-50 V בתוך דקה", "הנגד גדול מדי. הפריקה תימשך יותר מדקה")],
      };
    },
    total: (rows) => [out("סך הדרגות", rows.reduce((s, r) => s + (sheetNumber(r.values.kvar) ?? 0), 0), 0, "kvar")],
    example: [
      { name: "1", kvar: "25", contactor: "60", ohm: "120" },
      { name: "2", kvar: "25", contactor: "60", ohm: "120" },
      { name: "3", kvar: "50", contactor: "115", ohm: "68" },
      { name: "4", kvar: "50", contactor: "115", ohm: "68" },
      { name: "5", kvar: "100", contactor: "210", ohm: "33" },
    ],
  },
];

const SUBSTATION: SheetDef[] = [
  {
    id: "substation",
    unit: "substation",
    title: "חדר השנאי: חום, אוורור ונתיך",
    item: "חישוב",
    single: true,
    fields: [
      { key: "kva", label: "השנאי, kVA", kind: "select", options: kva },
      num("p0", "הפסדי ריקם", "kW"),
      num("pk", "הפסדי עומס", "kW"),
      num("load", "העמסה לחישוב", "%", { max: 150 }),
      num("other", "חום מציוד אחר בחדר", "kW", { min: 0 }),
      num("tout", "טמפרטורת חוץ בקיץ", "°C", { min: -10, max: 60 }),
      num("tmax", "טמפרטורה מותרת בחדר", "°C", { min: 0, max: 80 }),
      num("air", "ספיקת המפוח שנבחר", "m³/h"),
      num("fuse", "נתיך במתח הגבוה", "A"),
      why("מקור הנתונים וההנחות"),
    ],
    ask: { output: "חום בחדר", question: "כמה kW של חום צריך להוציא מהחדר?", hint: "הפסדי הריקם, ועוד הפסדי העומס כפול ריבוע ההעמסה, ועוד חום הציוד האחר.", tolerance: 0.03 },
    evaluate: ({ n, file }) => {
      const heat = transformerLosses(n("p0"), n("pk"), n("load") / 100) + n("other");
      const rise = n("tmax") - n("tout");
      const hv = n("kva") / (Math.sqrt(3) * 22);
      const chosen = sheetValue(file, "transformer", "kva");
      const outputs = [out("חום בחדר", heat, 1, "kW"), out("עליית טמפרטורה מותרת", rise, 0, "K")];
      if (rise > 0) outputs.push(out("ספיקת אוויר נדרשת", coolingAirflow(heat, rise), 0, "m³/h"));
      outputs.push(out("זרם במתח הגבוה", hv, 1, "A"), out("זרם מיתוג השנאי, בערך פי 12", 12 * hv, 0, "A"));
      return {
        outputs,
        checks: [
          check(rise > 0 && n("air") >= coolingAirflow(heat, rise), "האוורור מספיק", rise > 0 ? `המפוח ${f(n("air"), 0)} m³/h, ונדרשים ${f(coolingAirflow(heat, rise), 0)} m³/h` : "אוויר החוץ חם מהמותר בחדר. נדרש קירור או שנאי בהעמסה נמוכה יותר"),
          check(n("fuse") >= 1.5 * hv, "הנתיך גדול מהזרם הנקוב, עם מרווח", `הנתיך קטן מדי. נדרשים לפחות ${f(1.5 * hv, 0)} A`),
          ...(chosen ? [check(chosen === n("kva"), "אותו שנאי כמו ביחידה 4", `ביחידה 4 בחרתם ${chosen} kVA`)] : []),
        ],
      };
    },
    example: [{ kva: "1000", p0: "1.55", pk: "9", load: "100", other: "3.25", tout: "35", tmax: "40", air: "9000", fuse: "63", why: "הפסדי השנאי טיפוסיים, עד לקבלת נתוני היצרן. ציוד אחר: הלוח הראשי 2 kW והמשנקים 1.25 kW. הנתיך לפי התיאום של יחידה 10." }],
  },
  {
    id: "utility",
    unit: "substation",
    title: "התיאום עם חברת החשמל",
    item: "שאלה",
    fields: [
      name("מה שואלים"),
      { key: "need", label: "לאיזו החלטה זה נחוץ", kind: "text" },
      { key: "assumed", label: "ההנחה עד לתשובה", kind: "text" },
      { key: "answer", label: "התשובה, ותאריך", kind: "text", optional: true },
    ],
    suggest: () => [
      { name: "הספק הקצר של רשת המתח הגבוה בנקודת החיבור", need: "זרם הקצר, כושר הניתוק במתח הגבוה" },
      { name: "זרם התקלה לאדמה וזמן הניתוק שלו", need: "הארקת התחנה" },
      { name: "מיקום המונה ומי מתקין את משני הזרם", need: "תאי המתח הגבוה" },
      { name: "דרישות לחדר ולגישה אליו", need: "תוכנית החדר" },
      { name: "הגבלות על זרם התנעה והרמוניות", need: "מתנעים וקבלים" },
    ],
    suggestLabel: "הוספת השאלות הקבועות",
    example: [
      { name: "הספק הקצר של רשת המתח הגבוה בנקודת החיבור", need: "זרם הקצר, כושר הניתוק במתח הגבוה", assumed: "500 MVA" },
      { name: "זרם התקלה לאדמה וזמן הניתוק שלו", need: "הארקת התחנה", assumed: "אין הנחה. בלי הנתון לא מחשבים את עליית הפוטנציאל" },
    ],
  },
];

const CONTROL: SheetDef[] = [
  {
    id: "signals",
    unit: "control",
    title: "טבלת הכניסות והיציאות",
    item: "אות",
    fields: [
      { key: "name", label: "האות", kind: "text" },
      { key: "addr", label: "כתובת", kind: "text", hint: "למשל I0.0" },
      { key: "type", label: "סוג", kind: "select", options: [{ value: "DI", label: "כניסה בדידה" }, { value: "DO", label: "יציאה בדידה" }, { value: "AI", label: "כניסה אנלוגית" }, { value: "AO", label: "יציאה אנלוגית" }] },
      { key: "device", label: "ההתקן בשטח", kind: "text" },
      { key: "fail", label: "מה קורה בחוט קרוע", kind: "text" },
    ],
    evaluate: ({ t, row, rows }) => {
      const address = t("addr").toUpperCase();
      const letter = { DI: "I", DO: "Q", AI: "IW", AO: "QW" }[t("type")] ?? "";
      return {
        outputs: [],
        checks: [
          check(!rows.some((r) => r !== row && r.values.addr?.trim().toUpperCase() === address), "הכתובת לא חוזרת", "הכתובת הזאת כבר בשימוש בשורה אחרת"),
          check(new RegExp(`^${letter}\\d`).test(address), "הכתובת מתאימה לסוג", `כתובת מסוג זה מתחילה ב-${letter}`),
        ],
      };
    },
    total: (rows) => ["DI", "DO", "AI", "AO"].flatMap((k) => {
      const count = rows.filter((r) => r.values.type === k).length;
      return count > 0 ? [{ label: k, value: String(count) }] : [];
    }),
    example: [
      { name: "משאבה 1 פועלת", addr: "I0.0", type: "DI", device: "מגע עזר של המגען", fail: "הבקר רואה שהמשאבה לא פועלת, ונותן התרעה" },
      { name: "עומס יתר במשאבה 1", addr: "I0.1", type: "DI", device: "מגע סגור תמיד של מפסק המנוע", fail: "נראה כמו תקלה, והמשאבה נעצרת" },
      { name: "משאבה 1 באוטומט", addr: "I0.2", type: "DI", device: "בורר יד־0־אוטומט", fail: "המשאבה לא תופעל מהבקר" },
      { name: "מפלס נמוך במכל", addr: "I1.0", type: "DI", device: "מצוף, מגע סגור תמיד", fail: "נראה כמו מכל ריק, והמשאבות נעצרות" },
      { name: "מעגל החירום תקין", addr: "I1.1", type: "DI", device: "ממסר בטיחות", fail: "נראה כמו לחיצה על לחצן החירום" },
      { name: "הפעלת משאבה 1", addr: "Q0.0", type: "DO", device: "סליל המגען", fail: "המשאבה לא תופעל, והמשוב יגלה זאת" },
      { name: "הפעלת משאבה 2", addr: "Q0.1", type: "DO", device: "סליל המגען", fail: "המשאבה לא תופעל, והמשוב יגלה זאת" },
      { name: "התרעה כללית", addr: "Q0.6", type: "DO", device: "אות לחדר הבקרה", fail: "אין אות. לכן מגע סגור כשהכול תקין" },
      { name: "לחץ ביציאה", addr: "IW64", type: "AI", device: "משדר 4–20 mA, 0–10 bar", fail: "פחות מ-3.6 mA: התרעה ועצירה, לא לחץ נמוך" },
    ],
  },
  {
    id: "analog",
    unit: "control",
    title: "סיפי האותות האנלוגיים",
    item: "סף",
    fields: [name("הסף"), num("value", "ערך הסף", undefined, { min: -1000 }), num("low", "הערך ב-4 mA", undefined, { min: -1000, initial: "0" }), num("high", "הערך ב-20 mA", undefined, { min: -1000 }), { key: "unit", label: "יחידה", kind: "text" }, num("full", "המספר בבקר ב-20 mA", undefined, { initial: "27648", hint: "מדף הנתונים של הבקר" })],
    ask: { output: "הזרם", question: "כמה mA שולח המשדר כשהערך בדיוק בסף?", hint: "התחום של 16 mA מתחלק לפי הערך, ומתחיל ב-4: mA = 4 + 16 · (סף - תחתון) / (עליון - תחתון).", tolerance: 0.02 },
    evaluate: ({ n }) => {
      const s = analogSignal(n("value"), n("low"), n("high"), n("full"));
      return { outputs: [out("הזרם", s.milliamps, 1, "mA"), out("המספר בבקר", s.counts, 0)], checks: [check(s.milliamps >= 4 && s.milliamps <= 20, "הסף בתוך תחום המשדר", "הסף מחוץ לתחום המשדר")] };
    },
    example: [
      { name: "התרעת לחץ נמוך", value: "3", low: "0", high: "10", unit: "bar", full: "27648" },
      { name: "הפעלת משאבה נוספת", value: "3.5", low: "0", high: "10", unit: "bar", full: "27648" },
      { name: "הפעלת משאבה ראשונה", value: "4", low: "0", high: "10", unit: "bar", full: "27648" },
      { name: "הפעלת משאבת שמירת הלחץ", value: "5", low: "0", high: "10", unit: "bar", full: "27648" },
      { name: "עצירה", value: "6", low: "0", high: "10", unit: "bar", full: "27648" },
    ],
  },
];

const DRAWINGS: SheetDef = {
  id: "drawings",
  unit: "finish",
  title: "רשימת השרטוטים",
  item: "שרטוט",
  fields: [
    name("השרטוט"),
    { key: "no", label: "מספר", kind: "text" },
    { key: "scale", label: "קנה מידה", kind: "text", optional: true },
    { key: "rev", label: "מהדורה ותאריך", kind: "text" },
    { key: "status", label: "מצב", kind: "select", options: opts("בעבודה", "מוכן", "נבדק מול הטבלאות") },
  ],
  evaluate: ({ t }) => ({ outputs: [], checks: [check(t("status") === "נבדק מול הטבלאות", "נבדק", "עוד לא נבדק מול הטבלאות")] }),
  suggest: () => ["תרשים חד־קווי", "מבט חזית של הלוח הראשי", "תוכנית מאור", "תוכנית כוח ותוואי כבלים", "תוכנית הארקות", "חדר השנאי", "תוכנית פיקוד ובקרה"].map((n, i) => ({ name: n, no: `E-${String(i + 1).padStart(2, "0")}` })),
  suggestLabel: "הוספת השרטוטים הרגילים",
  example: [
    { name: "תרשים חד־קווי", no: "E-01", rev: "ב׳, 12.5", status: "נבדק מול הטבלאות" },
    { name: "מבט חזית של הלוח הראשי", no: "E-02", scale: "1:20", rev: "א׳, 28.4", status: "נבדק מול הטבלאות" },
    { name: "תוכנית מאור, אולם הייצור", no: "E-03", scale: "1:100", rev: "א׳, 28.4", status: "מוכן" },
    { name: "תוכנית כוח ותוואי כבלים", no: "E-04", scale: "1:200", rev: "א׳, 28.4", status: "בעבודה" },
  ],
};

const EXTENSIONS: SheetDef[] = [
  {
    id: "generator",
    unit: "ext-generator",
    title: "בחירת הגנרטור",
    item: "חישוב",
    single: true,
    fields: [
      num("kva", "הספק הגנרטור", "kVA"),
      num("pf", "גורם ההספק הנקוב", undefined, { max: 1, initial: "0.8" }),
      num("p", "עומס בעבודת גנרטור", "kW"),
      num("s", "הספק מדומה בעבודת גנרטור", "kVA"),
      num("start", "הספק ההתנעה הגדול ביותר", "kVA", { hint: "מטבלת המנועים" }),
      num("xd", "היגב מעבר x′d", undefined, { max: 1, hint: "מדף הנתונים, למשל 0.20" }),
      num("limit", "צניחת מתח מותרת", "%", { max: 40 }),
      why("סדר ההתנעות ומה מנותק"),
    ],
    ask: { output: "העמסת המנוע", question: "בכמה אחוזים עמוס מנוע הדיזל?", hint: "המנוע נושא את ההספק הפעיל: kW העומס חלקי kVA · cos φ של הגנרטור.", tolerance: 0.03 },
    evaluate: ({ n }) => {
      const g = generatorCheck({ kva: n("kva"), powerFactor: n("pf"), loadKw: n("p"), loadKva: n("s"), startKva: n("start"), transientReactance: n("xd") });
      return {
        outputs: [out("העמסת המנוע", g.kwShare * 100, 0, "%"), out("העמסת הגנרטור", g.kvaShare * 100, 0, "%"), out("צניחת המתח בהתנעה", g.dip * 100, 1, "%"), out("זרם נקוב", g.rated, 0, "A"), out("זרם קצר מתמשך, בערך פי 3", g.sustained, 0, "A")],
        checks: [
          check(g.kwShare <= 0.8, "עד 80% מההספק הפעיל", "מעל 80% מההספק הפעיל. אין רזרבה למדרגת עומס"),
          check(g.kvaShare <= 1, "ההספק המדומה בתחום", "ההספק המדומה גדול מהגנרטור"),
          check(g.dip * 100 <= n("limit"), "צניחת המתח מותרת", "צניחת המתח בהתנעה גדולה מהמותר"),
        ],
      };
    },
    example: [{ kva: "500", pf: "0.8", p: "293.7", s: "329.5", start: "386", xd: "0.2", limit: "15", why: "מעגלים ישירים ול-6, אחר כך ל-7, K1 ולבסוף K2. בין השלבים 10 עד 15 שניות. K3, ההפשרה והמטענים מנותקים." }],
  },
  {
    id: "relays",
    unit: "ext-hv-switchgear",
    title: "כיול הממסרים במתח הגבוה",
    item: "ממסר",
    fields: [
      name("הממסר"),
      num("rated", "הזרם הנקוב שהוא מגן עליו", "A"),
      num("is", "כיול ההגנה המושהית", "A"),
      num("k", "מקדם הזמן k", undefined, { max: 3 }),
      num("inst", "הפעלה מיידית", "A", { optional: true }),
      num("through", "קצר במתח הנמוך, כפי שנראה במתח הגבוה", "A"),
      num("inrush", "זרם מיתוג השנאי", "A"),
      num("clear", "זמן הניתוק של ההגנה שאחריו", "s"),
      why("הנימוק"),
    ],
    evaluate: ({ n, opt }) => {
      const time = normalInverseTime(n("through"), n("is"), n("k"));
      const inst = opt("inst");
      return {
        outputs: time === null ? [] : [out("זמן הפעלה בקצר במתח הנמוך", time, 2, "s"), out("מרווח מעל ההגנה שאחריו", time - n("clear"), 2, "s")],
        checks: [
          check(n("is") >= 1.2 * n("rated"), "הממסר לא פועל בעומס מלא", "הכיול קרוב מדי לזרם הנקוב"),
          check(time !== null && time - n("clear") >= 0.3, "מרווח של 0.3 שנייה לפחות", "המרווח קטן מ-0.3 שנייה"),
          ...(inst === null ? [] : [check(inst > n("inrush"), "ההפעלה המיידית מעל זרם המיתוג", "הממסר יפעל בכל חיבור של השנאי"), check(inst >= 1.3 * n("through"), "ההפעלה המיידית לא מגיעה לקצר במתח הנמוך", "קצר במתח הנמוך יפתח גם את המתח הגבוה")]),
        ],
      };
    },
    example: [
      { name: "מפסק השנאי", rated: "26.2", is: "35", k: "0.25", inst: "600", through: "460", inrush: "315", clear: "0.26", why: "מעל Q1, ומתחת לזרם הקצר בצד המתח הגבוה, 13.1 kA." },
      { name: "מפסק הכניסה, שני שנאים", rated: "52.5", is: "80", k: "0.35", through: "920", inrush: "630", clear: "0.66", why: "מתואם עם הממסר של כל שנאי. בלי הפעלה מיידית." },
    ],
  },
  {
    id: "parallel",
    unit: "ext-parallel-transformers",
    title: "חלוקת העומס בין שני שנאים",
    item: "חישוב",
    single: true,
    fields: [
      { key: "s1", label: "שנאי 1, kVA", kind: "select", options: kva },
      num("uk1", "uk של שנאי 1", "%", { max: 20 }),
      { key: "s2", label: "שנאי 2, kVA", kind: "select", options: kva },
      num("uk2", "uk של שנאי 2", "%", { max: 20 }),
      num("total", "העומס הכולל", "kVA"),
      num("tap", "הפרש בין יחסי ההשנאה", "%", { min: 0, max: 20 }),
      { key: "mode", label: "מצב המצמד בשגרה", kind: "select", options: opts("פתוח", "סגור") },
      num("ik", "זרם הקצר כשהשנאים במקביל", "kA"),
      { key: "icu", label: "כושר הניתוק של היציאות, kA", kind: "select", options: icu },
      why("הנימוק, והחיגורים"),
    ],
    evaluate: ({ n, t }) => {
      const s = parallelShare(n("total"), { kva: n("s1"), uk: n("uk1") }, { kva: n("s2"), uk: n("uk2") });
      const circulating = (n("tap") / (n("uk1") + (n("uk2") * n("s1")) / n("s2"))) * 100;
      return {
        outputs: [out("חלקו של שנאי 1", s.a, 0, "kVA"), out("חלקו של שנאי 2", s.b, 0, "kVA"), out("הסכום המרבי בלי עומס יתר", s.maxTotal, 0, "kVA"), out("זרם מסתובב בריקם", circulating, 1, "%"), out("העמסה כששנאי 2 מושבת", (n("total") / n("s1")) * 100, 0, "%")],
        checks: [
          check(n("total") <= s.maxTotal, "אף שנאי לא בעומס יתר", "אחד השנאים בעומס יתר, אף שהסכום קטן מההספק הכולל"),
          check(Math.abs(n("uk1") - n("uk2")) <= 0.1 * Math.min(n("uk1"), n("uk2")), "מתחי הקצר קרובים", "מתחי הקצר שונים ביותר מ-10%"),
          check(t("mode") === "פתוח" || n("icu") >= n("ik"), t("mode") === "פתוח" ? "בשגרה השנאים לא במקביל" : "הציוד עומד בקצר של שני השנאים", "הציוד לא עומד בזרם הקצר כשהמצמד סגור"),
        ],
      };
    },
    example: [{ s1: "1000", uk1: "6", s2: "1000", uk2: "6", total: "1302", tap: "0", mode: "פתוח", ik: "54.9", icu: "36", why: "המצמד פתוח בשגרה ונסגר רק כששנאי אחד מושבת. חיגור שניים מתוך שלושה בין שני המפסקים הראשיים והמצמד." }],
  },
  {
    id: "ups",
    unit: "ext-ups-dc",
    title: "המצברים של האל־פסק",
    item: "חישוב",
    single: true,
    fields: [
      num("kw", "העומס", "kW"),
      num("min", "זמן גיבוי", "דקות"),
      num("eta", "נצילות הממיר", undefined, { max: 1 }),
      num("v", "מתח המצברים", "V"),
      num("rate", "מקדם פריקה מהירה", undefined, { max: 1, hint: "מטבלת היצרן, לזמן הזה" }),
      num("age", "מקדם הזדקנות", undefined, { max: 1 }),
      num("ah", "הקיבולת שנבחרה", "Ah"),
      why("מה מחובר לאל־פסק"),
    ],
    evaluate: ({ n }) => {
      const b = upsBattery({ kw: n("kw"), minutes: n("min"), efficiency: n("eta"), batteryVoltage: n("v"), rateFactor: n("rate"), ageing: n("age") });
      return { outputs: [out("אנרגיה לעומס", b.energyKwh, 2, "kWh"), out("בלי המקדמים", b.naiveAh, 1, "Ah"), out("עם המקדמים", b.neededAh, 1, "Ah")], checks: [check(n("ah") >= b.neededAh, "הקיבולת מספיקה גם בסוף חיי המצבר", "הקיבולת קטנה מדי")] };
    },
    example: [{ kw: "20", min: "15", eta: "0.94", v: "384", rate: "0.5", age: "0.8", ah: "40", why: "תקשורת, שרתים, בקרים ומסכי תפעול. ההספק הוא הנחה, עם מקום לגידול." }],
  },
  {
    id: "dc",
    unit: "ext-ups-dc",
    title: "קווי הזרם הישר",
    item: "קו",
    fields: [name("הקו"), num("i", "זרם", "A"), num("length", "אורך", "m"), { key: "section", label: "חתך, mm²", kind: "select", options: cable }, num("from", "המתח הנמוך ביותר במצבר", "V"), num("need", "המתח שההתקן צריך", "V"), { key: "why", label: "מקור הנתונים", kind: "text" }],
    evaluate: ({ n }) => {
      const drop = dcDrop(n("i"), n("length"), n("section"));
      const end = n("from") - drop;
      return { outputs: [out("מפל המתח", drop, 1, "V"), out("המתח בהתקן", end, 1, "V")], checks: [check(end >= n("need"), "ההתקן יפעל גם במצבר כמעט ריק", "כשהמצבר כמעט ריק המתח לא מספיק")] };
    },
    example: [
      { name: "מנוע דריכת הקפיץ", i: "20", length: "40", section: "10", from: "97.2", need: "93.5", why: "85% מ-110 V, נתון טיפוסי" },
      { name: "סליל הפתיחה", i: "5", length: "40", section: "2.5", from: "97.2", need: "77", why: "70% מ-110 V, נתון טיפוסי" },
    ],
  },
];

export const SHEETS: readonly SheetDef[] = [
  ...OPENING,
  ...LIGHTING,
  MOTORS,
  TRANSFORMER,
  ...SINGLE_LINE,
  FAULT,
  LINES,
  ...SWITCHGEAR,
  ...EARTHING,
  SELECTIVITY,
  ...CAPACITORS,
  ...SUBSTATION,
  ...CONTROL,
  DRAWINGS,
  ...EXTENSIONS,
];

export function sheetDef(id: string): SheetDef {
  const def = SHEETS.find((s) => s.id === id);
  if (!def) throw new Error(`No such worksheet: ${id}`);
  return def;
}
export const unitSheets = (unit: string): SheetDef[] => SHEETS.filter((s) => s.unit === unit);

/** The example facility's sheets, in the project file's shape. */
export function exampleSheets(): ProjectFileData["sheets"] {
  return Object.fromEntries(SHEETS.map((s) => [s.id, { rows: s.example.map((values, i) => ({ id: String(i + 1), values: { ...values } })) }]));
}
