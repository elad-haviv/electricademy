import { getInterpretation } from "./interpretations";
import { readLegislationSource } from "./files";

/**
 * Word-for-word quoting of the legislation library.
 *
 * Lessons never retype a regulation freely: a quote is accepted only if it appears verbatim in the
 * library's source of that document. The check runs when a lesson is rendered and in the content tests,
 * so a quote that drifts from the source (or a source that is re-imported with different wording) fails loudly.
 *
 * The library is an import from Hebrew Wikisource, not the official gazette; a quote's `verified` date
 * says when it was last compared with the library, and each unit is compared with the official text
 * before it is published.
 */

/** Source text with link markup reduced to its visible label and whitespace collapsed. */
export function legislationPlainText(source: string): string {
  return source
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/[״“”]/g, '"')
    .replace(/[׳‘’]/g, "'")
    .replace(/[–־]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

const plainCache = new Map<string, string | null>();

function plainSource(slug: string): string | null {
  if (!plainCache.has(slug)) {
    const source = readLegislationSource(slug);
    plainCache.set(slug, source === null ? null : legislationPlainText(source));
  }
  return plainCache.get(slug) ?? null;
}

/** True when `quote` appears word for word in the library's source of the document `slug`. */
export function legislationHasQuote(slug: string, quote: string): boolean {
  const text = plainSource(slug);
  const needle = legislationPlainText(quote);
  return text !== null && needle.length > 0 && text.includes(needle);
}

/** Full official title from the source's <שם> line, without the "(תיקון: …)" note, or null. */
export function legislationTitle(slug: string): string | null {
  const source = readLegislationSource(slug);
  const line = source?.split("\n").find((l) => l.startsWith("<שם>"));
  if (!line) return null;
  return line.replace(/^<שם>\s*/, "").replace(/\s*\(תיקון[^)]*\)\s*$/, "").trim();
}

export interface LessonQuote {
  doc: string;
  quote: string;
}

/** Every <RegQuote doc="…" quote="…"> in an MDX source (attributes in any order, either quote style). */
export function extractRegQuotes(mdx: string): LessonQuote[] {
  const out: LessonQuote[] = [];
  for (const tag of mdx.match(/<RegQuote\b[\s\S]*?\/>/g) ?? []) {
    const attr = (name: string) => {
      const m = new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)'|\\{"((?:[^"\\\\]|\\\\.)*)"\\})`).exec(tag);
      if (!m) return null;
      return m[1] ?? m[2] ?? JSON.parse(`"${m[3]}"`);
    };
    const doc = attr("doc");
    const quote = attr("quote");
    out.push({ doc: doc ?? "", quote: quote ?? "" });
  }
  return out;
}

/** True when `quote` appears word for word in the published answer of the interpretation `id`. */
export function interpretationHasQuote(id: string, quote: string): boolean {
  const needle = quote.replace(/\s+/g, " ").trim();
  return needle.length > 0 && (getInterpretation(id)?.answer ?? []).some((p) => p.replace(/\s+/g, " ").includes(needle));
}

/** Every <InterpretationQuote id="…" quotes={["…"]}> in an MDX source. */
export function extractInterpretationQuotes(mdx: string): { id: string; quotes: string[] }[] {
  return (mdx.match(/<InterpretationQuote\b[\s\S]*?\/>/g) ?? []).map((tag) => {
    const list = /\bquotes=\{\[([\s\S]*?)\]\}/.exec(tag)?.[1] ?? "";
    return {
      id: /\bid="([^"]*)"/.exec(tag)?.[1] ?? "",
      quotes: (list.match(/"(?:[^"\\]|\\.)*"/g) ?? []).map((q) => JSON.parse(q) as string),
    };
  });
}

/* ───────────── Choosing a quote ───────────── */

/** A clause as it can be quoted, or a table, a figure or a formula, which cannot (`text` is null). */
export interface Clause {
  text: string | null;
  /** Where it stands inside its regulation, e.g. "(א)(2)"; "" when it has no letter of its own. */
  path: string;
  depth: number;
}

export interface LawSection {
  /** How it is called, e.g. "תקנה 2". */
  name: string;
  /** For the link; "" in a schedule, where the numbers start again. */
  number: string;
  title: string;
  clauses: Clause[];
}

const MARKER = /^\((?:[א-ת]{1,2}\d*|\d{1,3}[א-ת]?)\)\s*/;
/** Markup that is not words: a formula, a figure, a table, small print or an editor's note. */
const NOT_WORDS = /\[\[(?:תמונה|קובץ):|''|\(\(|\)\)\)/;
const MARKUP = /[[\]{}<>|]/;

const sectionsCache = new Map<string, LawSection[]>();

/** The regulations of a document with their clauses, one for each line of the source. */
export function lawSections(slug: string): LawSection[] {
  const known = sectionsCache.get(slug);
  if (known) return known;
  const unit = slug === "electricity-law" ? "סעיף" : "תקנה";
  const out: LawSection[] = [];
  let schedule = false;
  let section: LawSection | null = null;
  let path: string[] = [];
  for (const line of (readLegislationSource(slug) ?? "").split("\n")) {
    if (/^=+[^=]/.test(line)) {
      schedule ||= /תוספת|נספח/.test(line);
      section = null;
    } else if (line.startsWith("@")) {
      const [, number, title] = /^@ (\d+[א-ת]*\d*)\.\s*(.*)$/.exec(line) ?? [];
      path = [];
      section = number
        ? { name: schedule ? `תוספת, פרט ${number}` : `${unit} ${number}`, number: schedule ? "" : number, title: legislationPlainText((title ?? "").replace(/\s*\(תיקון:[^)]*\)\s*$/, "")), clauses: [] }
        : null;
      if (section) out.push(section);
    } else if (section && line.trim()) {
      const [, colons, rest] = /^(:+)-?\s*(.*)$/.exec(line) ?? [];
      const depth = colons?.length ?? 1;
      if (!rest || NOT_WORDS.test(rest) || MARKUP.test(legislationPlainText(rest))) {
        // the lines of one table are one gap
        if (section.clauses.at(-1)?.text !== null) section.clauses.push({ text: null, path: "", depth });
        continue;
      }
      path = path.slice(0, depth - 1);
      let marks = "";
      for (let left = rest; MARKER.test(left); left = left.replace(MARKER, "")) marks += MARKER.exec(left)![0].trim();
      while (path.length < depth - 1) path.push("");
      path.push(marks);
      section.clauses.push({ text: legislationPlainText(rest), path: path.join(""), depth });
    }
  }
  const found = out.filter((s) => s.clauses.some((c) => c.text));
  sectionsCache.set(slug, found);
  return found;
}

/** The quote of consecutive clauses, and how they are called. null when one of them cannot be quoted. */
export function quoteOf(slug: string, index: number, from: number, to: number): { reg: string; section: string; quote: string } | null {
  const section = lawSections(slug)[index];
  const clauses = section?.clauses.slice(from, to + 1) ?? [];
  if (!section || !clauses.length || clauses.some((c) => c.text === null)) return null;
  // the letters that all of them share; the first one's own letter is in the name and not in the quote
  const parts = clauses.map((c) => c.path.match(/\([^)]*\)/g) ?? []);
  let shared = 0;
  while (shared < parts[0]!.length && parts.every((p) => p[shared] === parts[0]![shared])) shared++;
  const path = parts[0]!.slice(0, shared).join("");
  const lines = clauses.map((c) => c.text!);
  if (path && path === clauses[0]!.path) while (MARKER.test(lines[0]!)) lines[0] = lines[0]!.replace(MARKER, "");
  return { reg: section.name + path, section: section.number, quote: lines.join("\n") };
}

const withoutMarker = (text: string) => {
  let t = text;
  while (MARKER.test(t)) t = t.replace(MARKER, "");
  return t;
};

type Place = { index: number; from: number; to: number };

/** Every place where a quote stands: its clauses in the document. A quote of several clauses has a line for each. */
function placesOf(slug: string, quote: string, max = Infinity): Place[] {
  const found: Place[] = [];
  const lines = quote.split("\n").map(legislationPlainText).filter(Boolean);
  if (!lines.length) return found;
  const last = lines.length - 1;
  for (const [index, { clauses }] of lawSections(slug).entries()) {
    for (let from = 0; from + last < clauses.length; from++) {
      const fits = lines.every((line, i) => {
        const text = clauses[from + i]!.text;
        if (text === null) return false;
        if (last === 0) return text.includes(line);
        if (i === 0) return text.endsWith(line);
        return i === last ? text.startsWith(line) || withoutMarker(text).startsWith(line) : text === line;
      });
      if (fits) found.push({ index, from, to: from + last });
      if (found.length >= max) return found;
    }
  }
  return found;
}

/** The place of a quote that is called `reg`. The same words can stand in other regulations; null when it is not sure which. */
export function findQuote(slug: string, quote: string, reg: string): Place | null {
  const places = placesOf(slug, quote);
  const called = places.map((p) => ({ p, name: quoteOf(slug, p.index, p.from, p.to)?.reg ?? "", section: lawSections(slug)[p.index]!.name }));
  const only = (some: typeof called) => (some.length === 1 ? some[0]!.p : null);
  const exact = called.filter((c) => c.name === reg);
  if (exact.length) return only(exact);
  // a part of what was quoted, and then the regulation as a whole
  const inside = called.filter((c) => c.name.startsWith(`${reg}(`));
  if (inside.length) return only(inside);
  const same = called.filter((c) => c.section === reg.replace(/\(.*$/, "").trim());
  return only(same.length ? same : called);
}

/** The paragraphs of a quote that stands word for word in the library, or null when it does not. */
export function quoteParagraphs(slug: string, quote: string): string[] | null {
  if (legislationHasQuote(slug, quote)) return [quote.replace(/\s+/g, " ").trim()];
  return quote.includes("\n") && placesOf(slug, quote, 1).length ? quote.split("\n").map((l) => l.trim()).filter(Boolean) : null;
}
