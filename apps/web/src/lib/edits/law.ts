"use server";

import { z } from "zod";
import { findQuote, LEGISLATION, lawSections, legislationTitle, quoteOf, type LawSection } from "@electricademy/content";
import type { Result } from "./actions";
import { manager } from "./manager";

/** The legislation library for the owner's quote picker. A quote is made here, from the library, and never from typed words. */

export interface FoundSection {
  doc: string;
  index: number;
  law: string;
  name: string;
  title: string;
  /** Its first words, or the ones that were looked for. */
  excerpt: string;
}
export interface QuoteAttrs {
  doc: string;
  reg: string;
  section: string;
  verified: string;
  quote: string;
  highlight: string;
  part: string;
}

const MAX_FOUND = 60;
const slug = z.enum(LEGISLATION.map((l) => l.slug) as [string, ...string[]]);
const index = z.number().int().min(0).max(5000);

const today = () => new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", year: "numeric" }).format(new Date());
const attrs = (doc: string, made: { reg: string; section: string; quote: string }): QuoteAttrs => ({ doc, ...made, verified: today(), highlight: "", part: "" });

export async function findSections(query: string, doc: string): Promise<Result<{ found: FoundSection[]; more: boolean }>> {
  return manager(async () => {
    const q = z.string().max(200).parse(query).replace(/[״“”]/g, '"').replace(/[׳‘’]/g, "'").replace(/[–־]/g, "-").replace(/\s+/g, " ").trim();
    const docs = doc ? [slug.parse(doc)] : LEGISLATION.map((l) => l.slug);
    const number = /^(?:תקנה |סעיף )?(\d+[א-ת]*\d*)$/.exec(q)?.[1];
    if (!q && !doc) return { ok: true, found: [], more: false };
    const words = q.split(" ").filter(Boolean);
    const found: FoundSection[] = [];
    for (const d of docs) {
      const law = legislationTitle(d) ?? d;
      lawSections(d).forEach((s: LawSection, i: number) => {
        const lines = s.clauses.flatMap((c) => (c.text ? [c.text] : []));
        const all = [s.title, ...lines].join(" ");
        if (number ? s.number !== number : !words.every((w) => all.includes(w))) return;
        const line = lines.find((l) => !number && words.length > 0 && words.every((w) => l.includes(w))) ?? lines[0] ?? "";
        const at = number || !words.length ? 0 : Math.max(0, line.indexOf(words[0]!) - 50);
        found.push({ doc: d, index: i, law, name: s.name, title: s.title, excerpt: `${at ? "..." : ""}${line.slice(at, at + 170)}${line.length > at + 170 ? "..." : ""}` });
      });
    }
    return { ok: true, found: found.slice(0, doc && !q ? undefined : MAX_FOUND), more: !(doc && !q) && found.length > MAX_FOUND };
  });
}

export async function openSection(doc: string, at: number): Promise<Result<{ section: LawSection; law: string }>> {
  return manager(async () => {
    const d = slug.parse(doc);
    const section = lawSections(d)[index.parse(at)];
    return section ? { ok: true, section, law: legislationTitle(d) ?? d } : { ok: false, error: "התקנה לא נמצאה" };
  });
}

export async function takeQuote(doc: string, at: number, from: number, to: number): Promise<Result<{ quote: QuoteAttrs }>> {
  return manager(async () => {
    const d = slug.parse(doc);
    const made = quoteOf(d, index.parse(at), index.parse(from), index.parse(to));
    return made ? { ok: true, quote: attrs(d, made) } : { ok: false, error: "בקטע שנבחר יש טבלה, נוסחה או תמונה, ואותן אי אפשר לצטט." };
  });
}

/** Where a quote on the page was taken from, to change its clauses or bring back all of their words. */
export async function placeOfQuote(doc: string, quote: string, reg: string): Promise<Result<{ index: number; from: number; to: number; full: QuoteAttrs | null }>> {
  return manager<{ index: number; from: number; to: number; full: QuoteAttrs | null }>(async () => {
    const d = slug.parse(doc);
    const place = findQuote(d, z.string().max(20_000).parse(quote), z.string().max(80).parse(reg));
    if (!place) return { ok: false, error: "לא ברור מאיזה סעיף נלקח הציטוט. אפשר למחוק אותו ולבחור מחדש." };
    const made = quoteOf(d, place.index, place.from, place.to);
    return { ok: true, ...place, full: made && attrs(d, made) };
  });
}
