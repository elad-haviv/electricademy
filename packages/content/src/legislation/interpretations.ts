import fs from "node:fs";
import path from "node:path";
import { contentRoot } from "../files";
import { getLegislationEntry } from "./manifest";

/**
 * Interpretations of the Electricity Law and its regulations ("פירושים", "החלטות ועדת הפירושים"),
 * as published by the Electricity Administration (מינהל החשמל). Data lives in
 * /content/interpretations/interpretations.json; question and answer are the published text,
 * summary is ours. Every entry links to its official source.
 */

/** The Electricity Administration's page that lists its interpretations. */
export const INTERPRETATIONS_SOURCE_URL = "https://www.gov.il/he/pages/peirushhokhasmalminhal";

export type InterpretationCategory = "protection" | "switchboards" | "wiring" | "circuits" | "sources" | "special" | "licensing";

export const INTERPRETATION_CATEGORIES: Record<InterpretationCategory, { title: string; description: string }> = {
  protection: { title: "הארקות והגנה בפני חישמול", description: "שיטות הגנה, לולאת תקלה, הארקת יסוד, השוואת פוטנציאלים ומפסקי מגן." },
  switchboards: { title: "לוחות חשמל", description: "מבנה הלוח, מיקומו, חיבורו וההגנה עליו." },
  wiring: { title: "מוליכים, כבלים ומובלים", description: "בחירת מוליכים, העמסה והגנה, התקנת כבלים ומובלים." },
  circuits: { title: "מעגלים סופיים וציוד", description: "בתי תקע, מפסקים, גופי תאורה ומכשירי חשמל." },
  sources: { title: "גנרטורים, אל־פסק ומקורות זינה", description: "גנרטורים, מערכות אל־פסק ומקורות זינה נוספים." },
  special: { title: "מתקנים מיוחדים", description: "אתרים רפואיים, בריכות, אתרי בנייה, חקלאות ובניינים רבי קומות." },
  licensing: { title: "רישוי, בדיקות ועבודה", description: "היקף הרישיונות, בדיקת מתקנים ועבודה במתקן חי." },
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
  /** ISO date (YYYY-MM-DD). */
  date: string;
  issuer: string;
  title: string;
  category: InterpretationCategory;
  regulations: InterpretationRef[];
  /** One or two sentences of ours: the ruling in short. */
  summary: string;
  /** The inquiry, one string per paragraph. */
  question: string[];
  /** The answer, one string per paragraph. */
  answer: string[];
  /** The official document. */
  sourceUrl: string;
}

let cache: Interpretation[] | null = null;

/** All interpretations, newest first. */
export function listInterpretations(): Interpretation[] {
  if (!cache) {
    const file = path.join(contentRoot(), "interpretations", "interpretations.json");
    const list = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Interpretation[]) : [];
    cache = [...list].sort((a, b) => b.date.localeCompare(a.date) || a.number.localeCompare(b.number));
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) errors.push(`${i.id}: bad date ${i.date}`);
    for (const r of i.regulations) if (!getLegislationEntry(r.slug)) errors.push(`${i.id}: unknown regulation ${r.slug}`);
    if (!i.title || !i.summary || i.question.length === 0 || i.answer.length === 0) errors.push(`${i.id}: missing text`);
    if (!/^https:\/\//.test(i.sourceUrl)) errors.push(`${i.id}: missing source`);
  }
  return errors;
}
