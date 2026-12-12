import fs from "node:fs";
import path from "node:path";
import { contentRoot } from "../files";
import { getLegislationEntry } from "./manifest";

/**
 * Interpretations of the Electricity Law and its regulations: the Interpretation Committee's decisions
 * ("החלטות ועדת הפירושים", from the IEC archive; see scripts/interpretations) and the Electricity
 * Administration's interpretations (מינהל החשמל, gov.il). Data lives in
 * /content/interpretations/interpretations.json; the text is the published one, summary is ours. Every entry links to its official source.
 */

/** The Electricity Administration's page that lists its interpretations. */
export const INTERPRETATIONS_SOURCE_URL = "https://www.gov.il/he/pages/peirushhokhasmalminhal";

/** The IEC's archive of the Interpretation Committee's decisions, by regulation. */
export const INTERPRETATIONS_IEC_URL = "https://iec-hamaagal.co.il/decisions_menu_interpretation_committee";

export type InterpretationCategory =
  | "protection"
  | "foundation-earthing"
  | "generators"
  | "conductor-loading"
  | "conductors"
  | "cables"
  | "switchboards"
  | "final-circuits"
  | "agricultural"
  | "medical"
  | "construction-sites"
  | "ups"
  | "traffic-signals"
  | "high-rise"
  | "overhead-networks"
  | "live-work"
  | "licenses"
  | "other";

/**
 * Categories follow the regulations, as in the IEC's archive of the committee's decisions.
 * `regulation` is the LEGISLATION slug a category's interpretations apply to by default.
 */
export const INTERPRETATION_CATEGORIES: Record<InterpretationCategory, { title: string; description: string; regulation?: string }> = {
  protection: { title: "הגנות בפני חישמול", description: "הארקות, איפוס (TN), הארקת הגנה (TT), זינה צפה (IT), מפסקי מגן ולולאת תקלה.", regulation: "earthing-and-shock-protection" },
  "foundation-earthing": { title: "הארקות יסוד", description: "טבעת גישור, מוליך הארקה ופס השוואת פוטנציאלים במבנים.", regulation: "foundation-earthing" },
  generators: { title: "התקנת גנרטורים", description: "גנרטורים קבועים וארעיים, מפסקי החלפה וחיבור למתקן.", regulation: "lv-generators" },
  "conductor-loading": { title: "העמסה והגנה של מוליכים וכבלים", description: "מבטחים, זרם מתמיד מרבי והגנה מפני העמסת יתר וקצר.", regulation: "conductor-loading-and-protection" },
  conductors: { title: "התקנת מוליכים", description: "מוליכים מבודדים, התקנה סמויה וגלויה, תיבות ואבזרים.", regulation: "conductors" },
  cables: { title: "התקנת כבלים", description: "כבלים במתח נמוך: עיבוד קצוות, התקנה גלויה, סמויה ובאדמה.", regulation: "lv-cables" },
  switchboards: { title: "התקנת לוחות", description: "מבנה הלוח, מיקומו, מרווחים, ציוד בלוח וחיבורו.", regulation: "switchboards" },
  "final-circuits": { title: "מעגלים סופיים", description: "בתי תקע, מפסקים, גופי תאורה, דודים ומכשירי חשמל.", regulation: "final-circuits" },
  agricultural: { title: "חצרים חקלאיים", description: "מתקני חשמל בחצרים חקלאיים.", regulation: "agricultural-premises" },
  medical: { title: "מתקנים רפואיים", description: "מתקני חשמל באתרים רפואיים.", regulation: "medical-sites" },
  "construction-sites": { title: "מתקן ארעי באתרי בנייה", description: "מתקן חשמלי ארעי באתר בנייה ובדיקותיו.", regulation: "construction-sites" },
  ups: { title: "מערכות אל־פסק", description: "התקנת מערכות אל־פסק (UPS) סטטיות.", regulation: "ups-systems" },
  "traffic-signals": { title: "רמזורים (תמרורי הוריה)", description: "מתקני חשמל לרמזורים במתח נמוך.", regulation: "traffic-signals" },
  "high-rise": { title: "מתקן ציבורי בבניין רב קומות", description: "חדר חשמל ומתקן חשמל ציבורי בבניין רב קומות.", regulation: "high-rise-public-installations" },
  "overhead-networks": { title: "רשתות עיליות", description: "רשתות חשמל עיליות במתח נמוך.", regulation: "lv-overhead-networks" },
  "live-work": { title: "עבודה במתקנים חיים", description: "עבודה ומדידה במתקן חי ובקרבתו.", regulation: "live-work" },
  licenses: { title: "רישיונות", description: "היקף הרישיונות ותחומי העבודה המותרים לכל סוג רישיון.", regulation: "licenses" },
  other: { title: "שונות", description: "נושאים שאינם תחת תקנה אחת." },
};

export interface InterpretationRef {
  /** A LEGISLATION slug. */
  slug: string;
  /** Section (תקנה / סעיף) number, for a link to its anchor. */
  section?: string;
}

export interface Interpretation {
  /** URL segment under /law/interpretations. */
  id: string;
  /** The published interpretation number. */
  number: string;
  /** ISO date (YYYY-MM-DD), when the document gives one. */
  date?: string;
  /** Where it first appeared, e.g. "חוברת 41 - יוני 88". */
  published?: string;
  issuer: string;
  title: string;
  category: InterpretationCategory;
  /** Regulations it applies to. */
  regulations: InterpretationRef[];
  /** One or two sentences of ours: the ruling in short. */
  summary?: string;
  /** The inquiry, one string per paragraph, when the document separates it. */
  question?: string[];
  /** The answer, one string per paragraph, when the document separates it. */
  answer?: string[];
  /** The full text, one string per paragraph, when it isn't split into inquiry and answer. */
  body?: string[];
  /** A scanned document with no text layer: only the title and the link are shown. */
  scanned?: boolean;
  /** The official document. */
  sourceUrl: string;
}

let cache: Interpretation[] | null = null;

/** All interpretations, by number. */
export function listInterpretations(): Interpretation[] {
  if (!cache) {
    const file = path.join(contentRoot(), "interpretations", "interpretations.json");
    const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Interpretation[]) : [];
    cache = [...list].sort((a, b) => a.number.localeCompare(b.number, "en", { numeric: true }));
  }
  return cache;
}

export function getInterpretation(id: string): Interpretation | undefined {
  return listInterpretations().find((i) => i.id === id);
}

/** Interpretations that cite a given law or regulation. */
export function interpretationsFor(slug: string): Interpretation[] {
  return listInterpretations().filter((i) => i.regulations.some((r) => r.slug === slug));
}

/** "/law/switchboards#s-27" for a reference. */
export function interpretationRefHref(ref: InterpretationRef): string {
  return `/law/${ref.slug}${ref.section ? `#s-${ref.section}` : ""}`;
}

/** Problems in the data, for the test suite: unknown categories or regulations, duplicate ids, bad dates. */
export function validateInterpretations(list: Interpretation[] = listInterpretations()): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const i of list) {
    if (seen.has(i.id)) errors.push(`${i.id}: duplicate id`);
    seen.add(i.id);
    if (!/^[a-z0-9-]+$/.test(i.id)) errors.push(`${i.id}: id is not url-safe`);
    if (!(i.category in INTERPRETATION_CATEGORIES)) errors.push(`${i.id}: unknown category ${i.category}`);
    if (i.date && !/^\d{4}-\d{2}-\d{2}$/.test(i.date)) errors.push(`${i.id}: bad date ${i.date}`);
    for (const r of i.regulations) if (!getLegislationEntry(r.slug)) errors.push(`${i.id}: unknown regulation ${r.slug}`);
    if (!i.title || !(i.scanned || (i.question?.length && i.answer?.length) || i.body?.length)) errors.push(`${i.id}: missing text`);
    if (!/^https:\/\//.test(i.sourceUrl)) errors.push(`${i.id}: missing source`);
  }
  return errors;
}
