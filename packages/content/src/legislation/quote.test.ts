import { describe, expect, it } from "vitest";
import { LEGISLATION } from "./manifest";
import { findQuote, lawSections, legislationHasQuote, quoteOf, quoteParagraphs } from "./quote";

describe("quotes that are chosen from the library", () => {
  it("offers only words that stand in the source, clause by clause", () => {
    let clauses = 0;
    let missing = 0;
    for (const { slug } of LEGISLATION) {
      const sections = lawSections(slug);
      expect(sections.length, slug).toBeGreaterThan(3);
      sections.forEach((s, index) =>
        s.clauses.forEach((c, i) => {
          if (c.text === null) return void missing++;
          clauses++;
          expect(c.text, `${slug} ${s.name}`).not.toMatch(/[[\]{}<>]|''|\(\(/);
          expect(legislationHasQuote(slug, c.text), `${slug} ${s.name}: ${c.text}`).toBe(true);
          const q = quoteOf(slug, index, i, i)!;
          expect(quoteParagraphs(slug, q.quote), `${slug} ${q.reg}`).toHaveLength(1);
        }),
      );
    }
    expect(clauses).toBeGreaterThan(3000);
    expect(missing).toBeLessThan(clauses / 10);
  });

  it("names the clause and joins consecutive ones", () => {
    const doc = "earthing-and-shock-protection";
    const index = lawSections(doc).findIndex((s) => s.name === "תקנה 2");
    const at = (from: number, to = from) => quoteOf(doc, index, from, to)!;
    expect(at(0)).toEqual({ reg: "תקנה 2(א)", section: "2", quote: "כל מיתקן יוגן בפני חישמול בהתאם להוראות תקנות אלה." });
    expect(at(1, 3).reg).toBe("תקנה 2(ב)");
    expect(at(1, 3).quote.split("\n").map((l) => l.slice(0, 9))).toEqual(["אמצעי ההג", "(1) איפוס", "(2) הארקת"]);
    expect(at(5).reg).toBe("תקנה 2(ב)(4)");
    expect(at(0, 1).reg).toBe("תקנה 2");
    expect(at(0, 1).quote.startsWith("(א) ")).toBe(true);
    const { quote } = at(1, 3);
    expect(quoteParagraphs(doc, quote)).toHaveLength(3);
    expect(findQuote(doc, quote, "תקנה 2(ב)")).toEqual({ index, from: 1, to: 3 });
    // cut at both ends, but never in the middle
    expect(quoteParagraphs(doc, quote.slice(6, -8))).toHaveLength(3);
    expect(quoteParagraphs(doc, quote.split("\n").filter((_, i) => i !== 1).join("\n"))).toBeNull();
    expect(quoteParagraphs(doc, quote.replace("איפוס", "אפוס"))).toBeNull();
  });

  it("finds the regulation that was quoted, also when only a part is left of it, and never another one", () => {
    for (const { slug } of LEGISLATION) {
      lawSections(slug).forEach((s, index) =>
        s.clauses.forEach((c, i) => {
          const made = c.text === null ? null : quoteOf(slug, index, i, i);
          if (!made) return;
          for (const quote of [made.quote, made.quote.split(" ").slice(0, 5).join(" ")]) {
            const found = findQuote(slug, quote, made.reg);
            if (found) expect(quoteOf(slug, found.index, found.from, found.to)!.reg, `${slug} ${made.reg}`).toBe(made.reg);
          }
        }),
      );
    }
    const doc = "electricity-law";
    const index = lawSections(doc).findIndex((s) => s.name === "סעיף 6");
    const i = lawSections(doc)[index]!.clauses.findIndex((c) => c.path === "(ב)");
    const { reg, quote } = quoteOf(doc, index, i, i)!;
    expect(findQuote(doc, quote.split(" ").slice(0, 5).join(" "), reg)).toEqual({ index, from: i, to: i });
  });
});
