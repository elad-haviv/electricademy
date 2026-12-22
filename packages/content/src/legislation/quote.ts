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
