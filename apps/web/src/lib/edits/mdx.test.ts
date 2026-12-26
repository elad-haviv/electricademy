import fs from "node:fs";
import path from "node:path";
import { contentRoot, extractRegQuotes, lawSections, quoteOf } from "@electricademy/content";
import { describe, expect, it } from "vitest";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { rehypeHeadings, type Heading } from "../headings";
import { changeSection, DocError, fromDoc, mergeBody, refOf, splitBlocks, toDoc, type DocNode } from "./mdx";
import { openPiece } from "./open";

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".mdx") ? [path.join(dir, e.name)] : []));
const files = ["lessons", "articles"].flatMap((d) => walk(path.join(contentRoot(), d)));
const bodyOf = (file: string) => fs.readFileSync(file, "utf8").replace(/^---[\s\S]*?\n---\n/, "");

const p = (...content: DocNode[]): DocNode => ({ type: "paragraph", content });
const t = (text: string, ...marks: DocNode["marks"] & object): DocNode => ({ type: "text", text, marks });
const doc = (...content: DocNode[]): DocNode => ({ type: "doc", content });
const save = (d: DocNode, current = "") => fromDoc(d, current, []);

describe("every page of the site", () => {
  it("comes back from the editor as it was", () => {
    for (const f of files) {
      const body = bodyOf(f);
      expect(splitBlocks(fromDoc(toDoc(body).doc, body, [])), f).toEqual(splitBlocks(body));
    }
  }, 60_000);

  it("can have any of its texts edited, with its numbers, formulas and links kept", () => {
    const failed: string[] = [];
    let edited = 0;
    const first = (n: DocNode): DocNode | undefined => (n.type === "text" ? n : n.content?.map(first).find(Boolean));
    for (const f of files) {
      const { doc: d } = toDoc(bodyOf(f));
      for (const block of d.content!) {
        const text = first(block);
        if (!text) continue;
        text.text = `בדיקה ${text.text}`;
        edited++;
      }
      try {
        fromDoc(d, bodyOf(f), []);
      } catch (e) {
        failed.push(`${path.basename(f)}: ${(e as Error).message}`);
      }
    }
    expect(edited).toBeGreaterThan(1500);
    expect(failed).toEqual([]);
  }, 60_000);
});

describe("text from the browser stays text", () => {
  it.each([
    "{process.env.AUTH_SECRET}",
    "<script>alert(1)</script>",
    "<Quiz question={1} />",
    "import fs from 'node:fs'",
    "export const x = 1",
    "$x$ ו-$$y$$",
    "# כותרת",
    "- פריט",
    "1. פריט",
    "| א | ב |",
    "**לא מודגש**",
    "[קישור](javascript:alert(1))",
    "&lt;b&gt;",
    "a \\ b ` c",
    "---",
  ])("%s", (text) => {
    const out = save(doc(p(t(text))));
    const back = toDoc(out);
    expect(back.pieces).toEqual([]);
    expect(back.doc).toEqual(doc({ type: "paragraph", content: [{ type: "text", text }] }));
  });

  it("refuses what the editor cannot make", () => {
    expect(() => save(doc({ type: "html", text: "<b>" }))).toThrow(DocError);
    expect(() => save(doc({ type: "locked", attrs: { ref: "<Quiz />" } }))).toThrow(DocError);
    expect(() => save(doc(p({ type: "chip", attrs: { ref: "0123456789abcdef" } })))).toThrow(DocError);
    expect(() => save(doc(p(t("x", { type: "link", attrs: { href: "javascript:alert(1)" } }))))).toThrow(DocError);
    expect(() => save(doc({ type: "media", attrs: { src: "https://evil.example/x.png", kind: "image" } }))).toThrow(DocError);
    expect(() => save(doc({ type: "media", attrs: { src: "/images/../../etc/x.png", kind: "image" } }))).toThrow(DocError);
    expect(() => save(doc({ type: "callout", attrs: { type: '"><Quiz /' }, content: [p(t("x"))] }))).toThrow(DocError);
  });

  it("keeps quotes and braces of a description inside its attribute", () => {
    const attrs = { src: "/media/00000000-0000-4000-8000-000000000000", kind: "image", alt: 'לוח "ראשי" {x} <b> & co', caption: "", width: "medium" };
    const out = save(doc({ type: "media", attrs }));
    expect(toDoc(out).doc.content![0]).toEqual({ type: "media", attrs });
  });
});

const cell = (attrs: DocNode["attrs"], ...content: DocNode[]): DocNode => ({ type: "tableCell", attrs, content });
const row = (...content: DocNode[]): DocNode => ({ type: "tableRow", content });
/** Saves a block, and reads what was written. */
const again = (d: DocNode) => {
  const source = save(doc(d));
  const back = toDoc(source).doc.content!;
  expect(back).toHaveLength(1);
  // and once more, with nothing kept of the source
  expect(save(doc(back[0]!))).toBe(source);
  return { source, node: back[0]! };
};

describe("tables", () => {
  it("fills up the short rows of a pasted table, and stays Markdown", () => {
    const { source, node } = again({ type: "table", content: [row(cell({}, p(t("שם")))), row(cell({}, p(t("זרם"))), cell({}, p(t("a|b"))))] });
    expect(source).toMatch(/^\| שם /);
    expect(node.content!.map((r) => r.content!.map((c) => c.content![0]!.content?.[0]!.text ?? ""))).toEqual([["שם", ""], ["זרם", "a|b"]]);
  });

  it("keeps joined cells, widths, looks, lists and formulas", () => {
    const list = { type: "bulletList", content: ["א", "ב"].map((x) => ({ type: "listItem", content: [p(t(x))] })) };
    const { source, node } = again({
      type: "table",
      attrs: { options: "headerRow totalRow bandRows evil", widths: "100 200 300" },
      content: [
        row(cell({ colspan: 2 }, p(t("<b> {x}"))), cell({ align: "left" }, p(t("ג")))),
        row(cell({ rowspan: 2 }, p(t("שורה")), p(t("שנייה"))), cell({}, list), cell({}, p({ type: "mathInline", attrs: { tex: "|x|" } }))),
        row(cell({}), cell({}, { type: "mathBlock", attrs: { tex: "x^2" } })),
      ],
    });
    expect(source).toMatch(/^<Table options="headerRow totalRow bandRows" widths="100 200 300">/);
    expect(node.attrs).toEqual({ options: "headerRow totalRow bandRows", widths: "100 200 300", rich: true });
    expect(node.content![0]!.content![0]).toMatchObject({ attrs: { colspan: 2 }, content: [{ content: [{ text: "<b> {x}" }] }] });
    expect(node.content![1]!.content![0]!.content).toHaveLength(2);
    expect(again({ type: "callout", attrs: { type: "tip" }, content: [node] }).node.content).toEqual([node]);
  });

  it("refuses cells that overlap, and what a cell cannot hold", () => {
    expect(() => save(doc({ type: "table", content: [row(cell({ rowspan: 5 }, p(t("א"))))] }))).toThrow(DocError);
    expect(() => save(doc({ type: "table", content: [row(cell({}, { type: "locked", attrs: { ref: "x" } }))] }))).toThrow(DocError);
  });
});

describe("formulas", () => {
  it("writes them in a sentence and on a line of their own", () => {
    expect(again(p(t("הזרם "), { type: "mathInline", attrs: { tex: "I_b\\le I_n" } }, t(" תמיד."))).source).toBe("הזרם $I_b\\le I_n$ תמיד.\n");
    expect(again({ type: "mathBlock", attrs: { tex: "R=\\frac{\\rho L}{S}" } }).source).toBe("$$\nR=\\frac{\\rho L}{S}\n$$\n");
  });
  it.each(["\\frac{", "x$ <Quiz /> $", "\\placeholder{}", "\\href{javascript:alert(1)}{x}", "\\nosuch", "$$\n\n<Quiz />"])("refuses %s", (tex) => {
    expect(() => save(doc(p(t("א "), { type: "mathInline", attrs: { tex } })))).toThrow(DocError);
    expect(() => save(doc({ type: "mathBlock", attrs: { tex } }))).toThrow(DocError);
  });
});

describe("quotes of the regulations", () => {
  const at = lawSections("final-circuits").findIndex((s) => s.clauses.length > 2 && s.clauses.every((c) => c.text));
  const made = quoteOf("final-circuits", at, 0, 1)!;
  const attrs = { doc: "final-circuits", ...made, verified: "26.12.2026", highlight: "", part: "" };

  it("keeps the wording and its highlights", () => {
    const { node, source } = again({ type: "regQuote", attrs: { ...attrs, highlight: "8-3 5-9 0-4 7-12" } });
    expect(node.attrs).toEqual({ ...attrs, highlight: "0-4 5-12" });
    expect(extractRegQuotes(source)).toEqual([{ doc: "final-circuits", quote: made.quote }]);
  });
  it("refuses a word that was changed, in any part of it", () => {
    const words = made.quote.split(" ");
    for (const i of [1, Math.floor(words.length / 2), words.length - 2]) {
      const quote = words.map((w, n) => (n === i ? `${w}ם` : w)).join(" ");
      expect(() => save(doc({ type: "regQuote", attrs: { ...attrs, quote } }))).toThrow(DocError);
    }
    expect(() => save(doc({ type: "regQuote", attrs: { ...attrs, doc: "../x" } }))).toThrow(DocError);
    expect(() => save(doc({ type: "regQuote", attrs: { ...attrs, reg: "x".repeat(100) } }))).toThrow(DocError);
  });
});

it("opens every picture and table of the site that can be ordinary content", () => {
  const opened = new Set<string>();
  for (const f of files) {
    for (const piece of toDoc(bodyOf(f)).pieces) {
      const made = openPiece(piece.source);
      if (!made) continue;
      opened.add(piece.name);
      const back = toDoc(save(doc(...made.blocks)));
      expect(back.pieces, piece.source).toEqual([]);
      expect(back.doc.content).toHaveLength(made.blocks.length);
    }
  }
  expect([...opened].sort()).toEqual(["AglPhoto", "BackupEnergyExample", "FloatingSupplyPath", "FloatingSupplyTable", "InsulationMonitorPhoto", "ResistivityTable"]);
});

describe("a changed page", () => {
  const body = 'פסקה עם <N>12 kV</N> ו-$x^2$.\n\n<Quiz question="?" choices={["א"]} answer={0} />\n\nסוף.\n';

  it("moves, removes and adds blocks around the locked ones", () => {
    const [first, quiz, end] = toDoc(body).doc.content!;
    expect(quiz!.type).toBe("locked");
    expect(fromDoc(doc(quiz!, p(t("חדש", { type: "bold" })), first!), body, [])).toBe(
      '<Quiz question="?" choices={["א"]} answer={0} />\n\n**חדש**\n\nפסקה עם <N>12 kV</N> ו-$x^2$.\n',
    );
    expect(fromDoc(doc(end!), body, [])).toBe("סוף.\n");
  });

  it("joins the repository's changes with the owner's", () => {
    const base = "א\n\nב\n\nג\n";
    expect(mergeBody("א1\n\nב\n\nג\n", base, "א\n\nב\n\nג1\n")).toEqual({ text: "א1\n\nב\n\nג1\n", conflicts: [] });
    const both = mergeBody("א\n\nב שלי\n\nג\n", base, "א\n\nב שלהם\n\nג\n");
    expect(both).toEqual({ text: "א\n\nב שלהם\n\nג\n", conflicts: [{ mine: "ב שלי", theirs: "ב שלהם" }] });
    expect(mergeBody("א\n\nב שלי\n\nג\n", base, "א\n\nב שלהם\n\nג\n", ["mine"]).text).toBe("א\n\nב שלי\n\nג\n");
  });
});

describe("what the editor can hand over", () => {
  const cell = (text: string, attrs = {}): DocNode => ({ type: "tableCell", attrs, content: [p(t(text))] });
  const row = (...content: DocNode[]): DocNode => ({ type: "tableRow", content });
  const again = (d: DocNode) => {
    const made = fromDoc(d, "", []);
    expect(fromDoc(toDoc(made).doc, made, [])).toBe(made);
    return made;
  };

  it("saves a table whose rows were joined whole", () => {
    const made = again(doc({ type: "table", content: [row(cell("א", { colspan: 2, rowspan: 2 })), row(), row(cell("ב"), cell("ג"))] }));
    expect(made).not.toContain("rowSpan");
    expect(made).toContain('colSpan="2"');
  });

  it("keeps formulas apart from each other and from dollar signs", () => {
    const math = (tex: string): DocNode => ({ type: "mathInline", attrs: { tex } });
    expect(again(doc(p(math("a"), math("b"), t("$5"))))).toBe("$a$ $b$\\$5\n");
  });

  it("joins neighbouring lists and tidies a caption", () => {
    const list = (x: string): DocNode => ({ type: "bulletList", content: [{ type: "listItem", content: [p(t(x))] }] });
    expect(again(doc(list("א"), list("ב")))).toBe("- א\n- ב\n");
    expect(again(doc({ type: "media", attrs: { src: "/images/articles/floating-supply-path.webp", kind: "image", alt: "שני  רווחים", caption: " א ", width: "full" } }))).toContain('alt="שני רווחים"');
  });

  it("reads references to formulas from the time they were locked", () => {
    const body = "לפני $x^2$ אחרי\n\n$$\ny\n$$\n";
    const old = doc(p(t("לפני חדש "), { type: "chip", attrs: { ref: refOf("$x^2$") } }), { type: "locked", attrs: { ref: refOf("$$\ny\n$$") } });
    expect(fromDoc(old, body, [])).toBe("לפני חדש $x^2$\n\n$$\ny\n$$\n");
  });
});

describe("changeSection", () => {
  const source = "פתיח\n\n## א\n\nטקסט *א*\n\n<Callout>\n## לא קטע\n</Callout>\n\n## ב $x$\n\n- ב\n\n## ג\n\nסוף\n";

  it("moves a whole section and keeps every block as it was", () => {
    const moved = changeSection(source, 0, "א", { type: "move", to: 2 })!;
    expect(moved.indexOf("## ג")).toBeLessThan(moved.indexOf("## א"));
    expect(moved.startsWith("פתיח\n\n## ב $x$")).toBe(true);
    expect([...splitBlocks(moved)].sort()).toEqual([...splitBlocks(source)].sort());
    expect(changeSection(moved, 2, "א", { type: "move", to: 0 })).toBe(source);
  });

  it("removes a section up to the next heading", () => {
    expect(changeSection(source, 0, "א", { type: "remove" })).toBe("פתיח\n\n## ב $x$\n\n- ב\n\n## ג\n\nסוף\n");
    expect(changeSection(source, 2, "ג", { type: "remove" })!.endsWith("- ב\n")).toBe(true);
  });

  it("renames a heading, as text and never as code", () => {
    const name = "מה <b>קורה</b> כש-{1+1} * 5$ ו_זה_?";
    const made = changeSection(source, 0, "א", { type: "rename", text: ` ${name}\n` })!;
    expect(changeSection(made, 0, name, { type: "rename", text: "א" })).toBe(source);
    expect(() => changeSection(source, 0, "א", { type: "rename", text: "  " })).toThrow(DocError);
    expect(() => changeSection(source, 1, "ב x", { type: "rename", text: "ב" })).toThrow(DocError);
  });

  it("refuses when another heading stands there", () => {
    expect(changeSection(source, 0, "ג", { type: "remove" })).toBeNull();
    expect(changeSection(source, 9, "א", { type: "remove" })).toBeNull();
  });

  it("knows the sections of every page as its contents list does", async () => {
    for (const f of files) {
      const body = bodyOf(f);
      const found: Heading[] = [];
      await compile(body, { remarkPlugins: [remarkMath, remarkGfm], rehypePlugins: [rehypeHeadings(found)] });
      found.forEach((h, i) => expect(changeSection(body, i, h.text, { type: "move", to: i }), `${f}: ${h.text}`).not.toBeNull());
      expect(changeSection(body, found.length, "", { type: "remove" }), f).toBeNull();
    }
  }, 120_000);
});
