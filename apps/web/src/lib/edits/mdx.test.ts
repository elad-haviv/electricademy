import fs from "node:fs";
import path from "node:path";
import { contentRoot } from "@electricademy/content";
import { describe, expect, it } from "vitest";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { rehypeHeadings, type Heading } from "../headings";
import { changeSection, DocError, fromDoc, mergeBody, splitBlocks, toDoc, type DocNode } from "./mdx";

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

it("squares a table that was pasted from Word", () => {
  const cell = (...content: DocNode[]): DocNode => ({ type: "tableCell", content });
  const row = (...content: DocNode[]): DocNode => ({ type: "tableRow", content });
  const list = { type: "bulletList", content: ["א", "ב"].map((x) => ({ type: "listItem", content: [p(t(x))] })) };
  const table = { type: "table", content: [row(cell(p(t("שם")))), row(cell(p(t("זרם")), p(t("נקוב"))), cell(list))] };
  const again = toDoc(fromDoc(doc(table), "", [])).doc.content![0]!;
  expect(again.content!.map((r) => r.content!.map((c) => `${c.type}:${(c.content![0]!.content ?? []).map((x) => x.text).join("")}`))).toEqual([
    ["tableHeader:שם", "tableHeader:"],
    ["tableCell:זרם נקוב", "tableCell:א ב"],
  ]);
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
