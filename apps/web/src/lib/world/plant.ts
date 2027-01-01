import { normal } from "./mimic";

/** A generator: stopped, starting, running with its breaker open, being synchronised, or feeding the generators' busbar. */
export type GenState = 0 | 0.5 | 1 | 2 | 3;

/** The state of the facility: what the SCADA panel, the 3D world and the outage scenario share. */
export interface Plant {
  mains: boolean;
  /** Breakers: the two transformers' mains, the bus coupler and the generators' main. */
  q1: boolean;
  q2: boolean;
  qc: boolean;
  qg: boolean;
  g: [GenState, GenState, GenState];
  /** What the UPS lives on. */
  ups: "line" | "bat";
  batt: number;
  /** Feeders that are closed. */
  f: { ups: boolean; chill: boolean; pump: boolean; light: boolean };
}

export const normalPlant = (): Plant => normal();

/** What can be looked at in the facility, in the order that the energy reaches it. Each key is a camera stop and a picture in /images/world. */
export const EQUIPMENT = [
  { key: "site", name: "מבט על", text: "כל המתקן: תחנת טרנספורמציה, גיבוי, שרתים, צ׳ילרים ומכון שאיבה." },
  { key: "mv", name: "מסדר מתח גבוה", text: "תא כניסה, תא מדידה, שני תאים לשנאים ותא רזרבי שהמפסק שלו פתוח. בחלון רואים את מצב המפסק ואת מקצר ההארקה." },
  { key: "dry", name: "שנאים יבשים", text: "ליפופי מתח גבוה יצוקים בשרף. בלי שמן, ולכן מתאימים גם לתוך מבנה. כל שנאי 1600 קילו־וולט־אמפר." },
  { key: "lv", name: "לוח מתח נמוך", text: "שני מפסקים ראשיים, מפסק מקשר ומפסק גנרטורים. נעילה מונעת חיבור של הגנרטורים יחד עם הרשת. בעבודה רגילה QC פתוח, והוא נסגר רק כששנאי אחד מנותק או כשהגנרטורים מזינים." },
  { key: "gens", name: "גנרטורים", text: "שלושה גנרטורי דיזל, כל אחד על שלדה משלו: רדיאטור, מנוע, אלטרנטור ומשתיק." },
  {
    key: "sync",
    name: "לוח סנכרון",
    text: "הסינכרוסקופ משווה בין הגנרטור הנכנס לפס הצבירה. סוגרים רק כשסדר הפאזות זהה, המתח והתדר כמעט שווים, והמחוג נע לאט לכיוון \"מהר\" ומתקרב לשעה 12.",
  },
  { key: "ups", name: "אל־פסק", text: "שתי יחידות המרה כפולה, ולצידן ארונות מצברים. המצבר מתחבר לקטע הזרם הישר שבין המיישר לממיר." },
  { key: "servers", name: "חוות שרתים", text: "חזיתות הארונות פונות זו לזו. האוויר הקר נכנס מהרצפה במעבר הקר." },
  { key: "chill", name: "צ׳ילרים", text: "שני צ׳ילרים מקוררי אוויר מקררים מים לכל הבניין. אחרי הפסקה הם חוזרים אחרונים." },
  { key: "pumps", name: "מכון שאיבה", text: "ארבע משאבות במקביל, כל אחת עם ממיר תדר, שסתום אל־חוזר ומגוף." },
  { key: "scada", name: "חדר בקרה", text: "הקיר מציג את אותו תרשים חד־קווי שלמטה, והוא מתעדכן עם התרחיש." },
] as const;

export type EquipmentKey = (typeof EQUIPMENT)[number]["key"];

export const isEquipment = (key: unknown): key is EquipmentKey => EQUIPMENT.some((e) => e.key === key);

export interface Step {
  /** When it happens in a real outage. The demonstration is faster. */
  at: string;
  text: string;
  look: EquipmentKey;
  /** How long the demonstration stays on it. */
  seconds: number;
  start: (p: Plant) => void;
  /** A generator is synchronised in it, so the synchroscope works. */
  sync?: true;
  /** The second half of the step, such as the breaker that closes once the generator is in step. */
  then?: (p: Plant) => void;
}

const feeders = (on: boolean): Plant["f"] => ({ ups: on, chill: on, pump: on, light: on });

/** The grid fails: batteries, generators, synchronising, and the loads in their order. */
export const OUTAGE: readonly Step[] = [
  {
    at: "0",
    text: "הרשת נפלה. המצברים מזינים את הממיר בלי רגע של הפסקה, והשרתים לא מרגישים.",
    look: "ups",
    seconds: 5,
    start: (p) => {
      p.mains = false;
      p.ups = "bat";
    },
  },
  {
    at: "2 שניות",
    text: "Q1 ו־Q2 נפתחים, העומסים מנותקים והגנרטורים מקבלים פקודת התנעה. תאורת החירום כבר דולקת, מהסוללות שלה.",
    look: "gens",
    seconds: 5,
    start: (p) => {
      p.q1 = p.q2 = false;
      p.f = feeders(false);
      p.g = [0.5, 0.5, 0.5];
      p.batt = 97;
    },
  },
  {
    at: "12 שניות",
    text: "G1 מוכן ראשון, ונסגר על פס צבירה מת. אין עם מה לסנכרן.",
    look: "sync",
    seconds: 4.5,
    start: (p) => {
      p.g = [1, 0.5, 0.5];
      p.batt = 93;
    },
    then: (p) => {
      p.g = [3, 1, 1];
    },
  },
  {
    at: "20 שניות",
    text: "G2 מסתנכרן אל G1: המתח והתדר כמעט שווים, המחוג נע לאט לשעה 12, והמפסק נסגר.",
    look: "sync",
    seconds: 8,
    sync: true,
    start: (p) => {
      p.g = [3, 2, 1];
      p.batt = 90;
    },
    then: (p) => {
      p.g = [3, 3, 1];
    },
  },
  {
    at: "27 שניות",
    text: "G3 מצטרף באותה דרך. כאן ממתינים לשלושתם לפני שמעמיסים.",
    look: "sync",
    seconds: 8,
    sync: true,
    start: (p) => {
      p.g = [3, 3, 2];
      p.batt = 87;
    },
    then: (p) => {
      p.g = [3, 3, 3];
    },
  },
  {
    at: "30 שניות",
    text: "QG נסגר, ואחריו המפסק המקשר QC. הלוח כולו חי, והגנרטורים מתחלקים בעומס.",
    look: "lv",
    seconds: 5,
    start: (p) => {
      p.qg = true;
      p.batt = 86;
    },
    then: (p) => {
      p.qc = true;
      p.f.light = true;
    },
  },
  {
    at: "35 שניות",
    text: "האל־פסק מוזן שוב מהלוח ומתחיל לטעון את המצברים. טעינה מלאה נמשכת שעות.",
    look: "servers",
    seconds: 4.5,
    start: (p) => {
      p.f.ups = true;
      p.ups = "line";
    },
  },
  {
    at: "45 שניות",
    text: "מכון השאיבה חוזר. המשאבות עולות אחת אחרי השנייה.",
    look: "pumps",
    seconds: 4.5,
    start: (p) => {
      p.f.pump = true;
    },
  },
  {
    at: "כמה דקות",
    text: "הצ׳ילרים אחרונים, אחרי זמן ההמתנה של המדחסים. עד אז מאגר מים קרים ומפוחים על האל־פסק שומרים על השרתים.",
    look: "chill",
    seconds: 5,
    start: (p) => {
      p.f.chill = true;
      p.batt = 87;
    },
  },
];

/** The grid is back: the same facility returns to it, with a short break, because the interlock never lets the two sources meet. */
export const RETURN: readonly Step[] = [
  {
    at: "0",
    text: "הרשת חזרה. ממתינים לראות שהיא יציבה, בדרך כלל 5 עד 15 דקות.",
    look: "scada",
    seconds: 4.5,
    start: (p) => {
      p.mains = true;
    },
  },
  {
    at: "אחרי ההמתנה",
    text: "מנתקים עומסים ופותחים את QG ואת QC. לרגע הלוח מת, והשרתים שוב על המצברים.",
    look: "lv",
    seconds: 5,
    start: (p) => {
      p.ups = "bat";
      p.batt -= 1;
      p.f = feeders(false);
      p.qg = p.qc = false;
    },
  },
  {
    at: "1 עד 3 שניות",
    text: "Q1 ו־Q2 נסגרים. הרשת מזינה את שני חצאי הלוח.",
    look: "lv",
    seconds: 4.5,
    start: (p) => {
      p.q1 = p.q2 = true;
      p.f.light = p.f.ups = true;
      p.ups = "line";
    },
  },
  {
    at: "בהדרגה",
    text: "המשאבות והצ׳ילרים חוזרים לפי הסדר.",
    look: "pumps",
    seconds: 4.5,
    start: (p) => {
      p.f.pump = true;
    },
    then: (p) => {
      p.f.chill = true;
    },
  },
  {
    at: "3 עד 5 דקות",
    text: "הגנרטורים מתקררים בלי עומס ונעצרים. המצברים ממשיכים להיטען.",
    look: "gens",
    seconds: 5,
    start: (p) => {
      p.g = [1, 1, 1];
    },
    then: (p) => {
      p.g = [0, 0, 0];
      p.batt = 88;
    },
  },
];

/** The facility after one half of a step. Steps never change the plant they get. */
export function apply(plant: Plant, change: (p: Plant) => void): Plant {
  const next = structuredClone(plant);
  change(next);
  return next;
}

/** The one-line diagram in words, for those who do not see it. */
export function describePlant(p: Plant): string {
  const q = (on: boolean) => (on ? "סגור" : "פתוח");
  const feeder = (on: boolean) => (on ? "מחובר" : "מנותק");
  return [
    p.mains ? "הרשת מחוברת" : "אין רשת",
    `Q1 ${q(p.q1)}, Q2 ${q(p.q2)}, QC ${q(p.qc)}, QG ${q(p.qg)}`,
    `גנרטורים על פס הצבירה: ${p.g.filter((g) => g === 3).length} מתוך 3`,
    `אל־פסק: ${p.ups === "bat" ? "מהמצברים" : "מהלוח"}, מצברים ${Math.round(p.batt)}%`,
    `מיזוג ${feeder(p.f.chill)}, שאיבה ${feeder(p.f.pump)}, תאורה ${feeder(p.f.light)}`,
  ].join(". ");
}
