import { createHash } from "node:crypto";
import type { PhrasingContent, Root, RootContent } from "mdast";
import type { MdxJsxAttribute, MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import { diff3Merge } from "node-diff3";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { getLegislationEntry, quoteParagraphs } from "@electricademy/content";
import { isImageSrc } from "./keys";
import { readRanges, writeRanges } from "./marks";
import { columnWidths, PLAIN_TABLE, placeCells, tableOptions, toSpan } from "./table";
import { goodTex } from "./tex";

/**
 * Between the MDX of a lesson or an article and the document of the visual editor. Runs on the server only.
 *
 * The browser never sends MDX: MDX is code that the server runs. It sends the editor's document, where text is text
 * and every component is a reference (`ref`) to a piece of source the server already holds. What is written back is
 * built here from a closed list of node types, parsed again, and refused unless it says the same thing.
 * A block that was not touched keeps its source, character for character.
 */

export interface Mark {
  type: "bold" | "italic" | "strike" | "code" | "link";
  attrs?: { href?: string };
}
export interface DocNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
  marks?: Mark[];
}

/** A piece of source that the editor shows as it really looks and does not edit. */
export interface LockedPiece {
  ref: string;
  source: string;
  /** Component name, or "text". */
  name: string;
  inline: boolean;
}

const parser = unified().use(remarkParse).use(remarkMath).use(remarkGfm).use(remarkMdx);
const parse = (source: string) => parser.parse(source) as Root;

interface Raw {
  type: "raw";
  value: string;
}
const writer = unified()
  .use(remarkStringify, {
    bullet: "-",
    emphasis: "*",
    strong: "*",
    rule: "-",
    handlers: { raw: (node: Raw) => node.value } as never,
  })
  .use(remarkMath)
  .use(remarkGfm)
  .use(remarkMdx);
const stringify = (children: RootContent[]) => (writer.stringify({ type: "root", children }) as string).trim();

/** Content-addressed, so a reference still holds after the text around it changed, or in a restored copy. */
export const refOf = (source: string) => createHash("sha256").update(source).digest("hex").slice(0, 16);

const sliceOf = (source: string, node: { position?: Root["position"] }) =>
  source.slice(node.position!.start.offset!, node.position!.end.offset!);

/** The top-level blocks of a text, each with its own source. */
export function splitBlocks(source: string): string[] {
  return parse(source).children.map((n) => sliceOf(source, n));
}

/** The one block of a source, for whoever needs to look inside it. */
export const parseBlock = (source: string): RootContent | undefined => parse(source).children[0];

/* ───────────── MDX → editor ───────────── */

export const MEDIA_WIDTHS = ["full", "medium", "small"] as const;
export const MEDIA_KINDS = ["image", "video", "file"] as const;
const MEDIA_ATTRS = ["src", "kind", "alt", "caption", "width"] as const;
const CALLOUT_TYPES = ["tip", "note", "warning"];

/** Thrown inside the conversion of a block that the editor cannot hold: the whole block is then locked. */
class Unsupported extends Error {}

function stringAttrs(node: MdxJsxFlowElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of node.attributes) {
    if (a.type !== "mdxJsxAttribute" || typeof a.value !== "string") throw new Unsupported();
    out[a.name] = a.value;
  }
  return out;
}

class Reader {
  readonly pieces = new Map<string, LockedPiece>();
  constructor(private readonly source: string) {}

  private lock(node: { position?: Root["position"]; type: string }, inline: boolean): string {
    const source = sliceOf(this.source, node);
    const ref = refOf(source);
    const name = "name" in node && typeof node.name === "string" ? node.name : "text";
    this.pieces.set(ref, { ref, source, name, inline });
    return ref;
  }

  inline(nodes: readonly PhrasingContent[], marks: Mark[] = []): DocNode[] {
    const withMark = (node: { children: PhrasingContent[] }, mark: Mark) => this.inline(node.children, [...marks, mark]);
    return nodes.flatMap((n): DocNode[] => {
      switch (n.type) {
        case "text":
          return [{ type: "text", text: n.value.replace(/[ \t]*\r?\n[ \t]*/g, " "), marks }];
        case "strong":
          return withMark(n, { type: "bold" });
        case "emphasis":
          return withMark(n, { type: "italic" });
        case "delete":
          return withMark(n, { type: "strike" });
        case "inlineCode":
          return [{ type: "text", text: n.value, marks: [...marks, { type: "code" }] }];
        case "link":
          if (n.title || !isHref(n.url)) throw new Unsupported();
          return withMark(n, { type: "link", attrs: { href: n.url } });
        case "break":
          return [{ type: "hardBreak" }];
        case "inlineMath":
          return [{ type: "mathInline", attrs: { tex: n.value }, marks }];
        case "mdxJsxTextElement":
          return [{ type: "chip", attrs: { ref: this.lock(n, true) }, marks }];
        default:
          throw new Unsupported();
      }
    });
  }

  private block(n: RootContent, top: boolean): DocNode {
    switch (n.type) {
      case "paragraph":
        return { type: "paragraph", content: this.inline(n.children) };
      case "heading":
        if (n.depth < 2 || n.depth > 4) throw new Unsupported();
        return { type: "heading", attrs: { level: n.depth }, content: this.inline(n.children) };
      case "thematicBreak":
        return { type: "horizontalRule" };
      case "math":
        if (n.meta) throw new Unsupported();
        return { type: "mathBlock", attrs: { tex: n.value } };
      case "blockquote":
        return { type: "blockquote", content: n.children.map((c) => this.block(c, false)) };
      case "list":
        return {
          type: n.ordered ? "orderedList" : "bulletList",
          attrs: n.ordered ? { start: n.start ?? 1 } : {},
          content: n.children.map((item) => {
            if (typeof item.checked === "boolean") throw new Unsupported();
            const content = item.children.map((c) => this.block(c, false));
            if (content[0]?.type !== "paragraph") throw new Unsupported();
            return { type: "listItem", content };
          }),
        };
      case "table":
        return {
          type: "table",
          content: n.children.map((row, r) => ({
            type: "tableRow",
            content: row.children.map((cell, c) => ({
              type: r === 0 ? "tableHeader" : "tableCell",
              attrs: { align: n.align?.[c] ?? null },
              content: [{ type: "paragraph", content: this.inline(cell.children) }],
            })),
          })),
        };
      case "mdxJsxFlowElement": {
        if (n.name === "Table") return this.table(n);
        if (!top) throw new Unsupported();
        if (n.name === "Media") {
          const a = stringAttrs(n);
          if (n.children.length || !isMedia(a)) throw new Unsupported();
          return { type: "media", attrs: Object.fromEntries(MEDIA_ATTRS.map((k) => [k, a[k] ?? ""])) };
        }
        if (n.name === "Callout") {
          const { type = "note", ...rest } = stringAttrs(n);
          if (!CALLOUT_TYPES.includes(type) || Object.keys(rest).length || !n.children.length) throw new Unsupported();
          return { type: "callout", attrs: { type }, content: n.children.map((c) => this.block(c as RootContent, false)) };
        }
        if (n.name === "RegQuote") {
          const a = Object.fromEntries(QUOTE_ATTRS.map((k) => [k, ""]));
          for (const attr of n.attributes) {
            const value = attr.type === "mdxJsxAttribute" ? textValue(attr.value) : null;
            if (attr.type !== "mdxJsxAttribute" || value === null || !(attr.name in a)) throw new Unsupported();
            a[attr.name] = value;
          }
          // a quote that is not in the library any more shows as the page shows it
          if (n.children.length || !quoteParagraphs(a.doc!, a.quote!)) throw new Unsupported();
          return { type: "regQuote", attrs: a };
        }
        throw new Unsupported();
      }
      default:
        throw new Unsupported();
    }
  }

  private table(n: MdxJsxFlowElement): DocNode {
    const { options = "", widths = "", ...rest } = stringAttrs(n);
    if (Object.keys(rest).length) throw new Unsupported();
    const parts = (of: MdxJsxFlowElement, name: string) =>
      of.children.map((c) => {
        if (c.type !== "mdxJsxFlowElement" || c.name !== name) throw new Unsupported();
        return c;
      });
    return {
      type: "table",
      attrs: { options, widths },
      content: parts(n, "Row").map((row) => ({
        type: "tableRow",
        content: parts(row, "Cell").map((cell) => {
          const { colSpan, rowSpan, align = null, ...other } = stringAttrs(cell);
          if (Object.keys(other).length) throw new Unsupported();
          const content = cell.children.map((c) => this.block(c as RootContent, false));
          if (content.some((c) => !CELL_BLOCKS.includes(c.type))) throw new Unsupported();
          return { type: "tableCell", attrs: { align, ...toSpan(colSpan, rowSpan) }, content: content.length ? content : [{ type: "paragraph" }] };
        }),
      })),
    };
  }

  top(n: RootContent): DocNode {
    const known = new Map(this.pieces);
    try {
      return clean(this.block(n, true));
    } catch (error) {
      if (!(error instanceof Unsupported)) throw error;
      // chips of a block that turned out to be locked as a whole
      for (const ref of this.pieces.keys()) if (!known.has(ref)) this.pieces.delete(ref);
      return { type: "locked", attrs: { ref: this.lock(n, false) } };
    }
  }
}

const QUOTE_ATTRS = ["doc", "reg", "section", "verified", "quote", "highlight", "part"] as const;
/** What a cell of a table can hold. */
const CELL_BLOCKS = ["paragraph", "bulletList", "orderedList", "mathBlock"];

/** The text of an attribute: `a="..."` or `a={"..."}`. */
function textValue(value: MdxJsxAttribute["value"]): string | null {
  if (typeof value === "string") return value;
  try {
    const v: unknown = JSON.parse(value?.value ?? "null");
    return typeof v === "string" ? v : null;
  } catch {
    return null;
  }
}

const isMedia = (a: Record<string, unknown>) =>
  Object.keys(a).every((k) => (MEDIA_ATTRS as readonly string[]).includes(k)) &&
  typeof a.src === "string" &&
  isImageSrc(a.src) &&
  MEDIA_KINDS.includes(a.kind as never) &&
  MEDIA_WIDTHS.includes((a.width || "full") as never);

/** Web and mail addresses, and pages of this site. Never javascript:, data: or another site without its scheme. */
export const isHref = (href: string) => /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d-]+|\/(?!\/)[^\s\\]*|#[^\s]*)$/i.test(href) && href.length <= 2000;

/** The editor's document of a text, and the pieces of source it refers to. */
export function toDoc(source: string): { doc: DocNode; pieces: LockedPiece[] } {
  const reader = new Reader(source);
  const content = parse(source).children.map((n) => reader.top(n));
  return { doc: { type: "doc", content }, pieces: [...reader.pieces.values()] };
}

/* ───────────── One form for comparing ───────────── */

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

const markKey = (marks: readonly Mark[] | undefined) => JSON.stringify((marks ?? []).map((m) => [m.type, m.attrs?.href ?? ""]).sort());
const MARK_ORDER: Mark["type"][] = ["link", "bold", "italic", "strike", "code"];

function cleanInline(nodes: readonly DocNode[]): DocNode[] {
  const out: DocNode[] = [];
  for (const n of nodes) {
    const marks = [...(n.marks ?? [])]
      .map((m) => (m.type === "link" ? { type: m.type, attrs: { href: String(m.attrs?.href ?? "") } } : { type: m.type }))
      .sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
    const last = out.at(-1);
    if (n.type === "text") {
      const text = (n.text ?? "").replace(/[\r\n\t]+/g, " ");
      if (!text) continue;
      if (last?.type === "text" && markKey(last.marks) === markKey(marks)) last.text += text;
      else out.push({ type: "text", text, ...(marks.length && { marks }) });
    } else if (n.type === "hardBreak") out.push({ type: "hardBreak" });
    else if (n.type === "mathInline") {
      const tex = oneLine(String(n.attrs?.tex ?? ""));
      // the dollar signs of two formulas that touch would read as one
      if (tex && last?.type === n.type) out.push({ type: "text", text: " " });
      if (tex) out.push({ type: n.type, attrs: { tex }, ...(marks.length && { marks }) });
    } else out.push({ type: n.type, attrs: { ref: n.attrs?.ref }, ...(marks.length && { marks }) });
  }
  // spaces at the ends of a line do not show, and Markdown does not keep them
  out.forEach((n, i) => {
    if (n.type !== "text") return;
    if (i === 0 || out[i - 1]!.type === "hardBreak") n.text = n.text!.trimStart();
    if (i === out.length - 1 || out[i + 1]!.type === "hardBreak") n.text = n.text!.trimEnd();
  });
  const kept = out.filter((n) => n.type !== "text" || n.text);
  while (kept.at(-1)?.type === "hardBreak") kept.pop();
  while (kept[0]?.type === "hardBreak") kept.shift();
  return kept;
}

const KEPT_ATTRS: Record<string, string[]> = {
  heading: ["level"],
  orderedList: ["start"],
  callout: ["type"],
  locked: ["ref"],
  mathBlock: ["tex"],
  regQuote: [...QUOTE_ATTRS],
};

const isList = (n: DocNode | undefined) => n?.type === "bulletList" || n?.type === "orderedList";
const joined = (a: DocNode, b: DocNode): DocNode => ({ ...a, content: [...(a.content ?? []), ...(b.content ?? [])] });
/** Two lists of one kind, one after the other, are one list in Markdown. */
const joinLists = (nodes: readonly DocNode[]) =>
  nodes.reduce<DocNode[]>((out, n) => {
    const last = out.at(-1);
    return last && isList(n) && last.type === n.type ? [...out.slice(0, -1), joined(last, n)] : [...out, n];
  }, []);

/** Without what carries no meaning, so that two documents that say the same are equal. */
function clean(n: DocNode): DocNode {
  if (n.type === "table") return cleanTable(n);
  if (n.type === "mathBlock") return { type: n.type, attrs: { tex: String(n.attrs?.tex ?? "").trim() } };
  if (n.type === "regQuote") {
    const a = Object.fromEntries(QUOTE_ATTRS.map((k) => [k, String(n.attrs?.[k] ?? "")]));
    return { type: n.type, attrs: { ...a, highlight: writeRanges(readRanges(a.highlight, a.quote!.length)), part: a.part ? "true" : "" } };
  }
  if (n.type === "media") return { type: n.type, attrs: Object.fromEntries(MEDIA_ATTRS.map((k) => [k, k === "src" ? String(n.attrs?.src ?? "") : oneLine(String(n.attrs?.[k] ?? "")).slice(0, 500).trim()])) };
  const attrs = Object.fromEntries((KEPT_ATTRS[n.type] ?? []).map((k) => [k, n.attrs?.[k] ?? (k === "start" ? 1 : k === "align" ? null : "")]));
  const isText = n.type === "paragraph" || n.type === "heading";
  let content = isText ? cleanInline(n.content ?? []) : (n.content ?? []).map(clean);
  // an empty paragraph shows nothing; a list item always holds one
  if (!isText && n.type !== "listItem") {
    content = content.filter((c) => !((c.type === "paragraph" || c.type === "heading") && !c.content?.length) && !(c.type === "mathBlock" && !c.attrs?.tex));
  }
  if (n.type !== "doc") content = joinLists(content);
  return { type: n.type, ...(Object.keys(attrs).length && { attrs }), ...(content.length && { content }) };
}

const alignOf = (cell: DocNode) => (["left", "right", "center"].includes(String(cell.attrs?.align)) ? String(cell.attrs!.align) : null);

/**
 * Markdown holds a table with a first row of headings and a line of text in each cell. One that says more, or looks
 * otherwise, is "rich", and is written with <Table>.
 */
function cleanTable(n: DocNode): DocNode {
  const whole = n.content ?? [];
  // joining all the cells of whole rows leaves rows with nothing in them, and cells that are as tall as they were
  const rows = whole.flatMap((row, r): (DocNode & { content: DocNode[] })[] =>
    row.content?.length
      ? [{ ...row, content: row.content.map((c) => ({ ...c, attrs: { ...c.attrs, rowspan: whole.slice(r, r + toSpan(1, c.attrs?.rowspan).rowspan).filter((x) => x.content?.length).length + Math.max(0, r + toSpan(1, c.attrs?.rowspan).rowspan - whole.length) } })) }]
      : [],
  );
  const options = tableOptions(n.attrs?.options ?? PLAIN_TABLE).join(" ");
  const { cols } = placeCells(rows.map((row) => row.content!.map((c) => toSpan(c.attrs?.colspan, c.attrs?.rowspan))));
  const widths = columnWidths(n.attrs?.widths, cols)?.join(" ") ?? "";
  let rich = options !== PLAIN_TABLE || widths !== "";
  const heads = rows[0]?.content?.map(alignOf) ?? [];
  const content = rows.map((row) => ({
    type: "tableRow",
    content: row.content!.map((cell, c): DocNode => {
      const span = toSpan(cell.attrs?.colspan, cell.attrs?.rowspan);
      const all = (cell.content ?? []).map(clean);
      const said = all.filter((c) => c.type !== "paragraph" || c.content?.length);
      const has = (c: DocNode): boolean => c.type === "hardBreak" || (c.type === "mathInline" && String(c.attrs?.tex).includes("|")) || Boolean(c.content?.some(has));
      if (span.colspan > 1 || span.rowspan > 1 || said.length > 1 || said.some((c) => c.type !== "paragraph" || has(c))) rich = true;
      // Markdown aligns whole columns
      if (alignOf(cell) !== heads[c]) rich = true;
      return { type: "tableCell", attrs: { align: alignOf(cell), ...span }, content: said.length ? joinLists(said) : [{ type: "paragraph" }] };
    }),
  }));
  return { type: "table", attrs: { options, widths, rich }, content };
}

const same = (a: DocNode, b: DocNode) => JSON.stringify(a) === JSON.stringify(b);

/* ───────────── Editor → MDX ───────────── */

/** A document that cannot be saved, with the reason in Hebrew. */
export class DocError extends Error {}

const refuse = (why = "יש בעמוד רכיב שהעורך לא מכיר, ולכן לא נשמר דבר."): never => {
  throw new DocError(why);
};

function inlineToMdast(nodes: readonly DocNode[], source: (ref: unknown) => string, depth = 0): PhrasingContent[] {
  const kind = MARK_ORDER[depth];
  if (!kind || kind === "code") {
    return nodes.map((n): PhrasingContent => {
      if (n.type === "hardBreak") return { type: "break" };
      if (n.type === "chip") return { type: "raw", value: source(n.attrs?.ref) } as unknown as PhrasingContent;
      if (n.type === "mathInline") return { type: "inlineMath", value: checkTex(n.attrs?.tex) } as PhrasingContent;
      if (n.type !== "text") return refuse();
      return n.marks?.some((m) => m.type === "code") ? { type: "inlineCode", value: n.text! } : { type: "text", value: n.text! };
    });
  }
  const out: PhrasingContent[] = [];
  for (let i = 0; i < nodes.length; ) {
    const mark = nodes[i]!.marks?.find((m) => m.type === kind);
    const key = JSON.stringify(mark ?? null);
    let j = i + 1;
    while (j < nodes.length && JSON.stringify(nodes[j]!.marks?.find((m) => m.type === kind) ?? null) === key) j++;
    const children = inlineToMdast(nodes.slice(i, j), source, depth + 1);
    if (!mark) out.push(...children);
    else if (kind === "link") {
      const url = mark.attrs?.href ?? "";
      if (!isHref(url)) refuse(`הכתובת של הקישור לא תקינה: ${url.slice(0, 80)}`);
      out.push({ type: "link", url, children: children as never });
    } else out.push({ type: kind === "bold" ? "strong" : kind === "italic" ? "emphasis" : "delete", children });
    i = j;
  }
  return out;
}

function checkTex(value: unknown): string {
  const tex = String(value ?? "");
  return goodTex(tex) ? tex : refuse(`אחת הנוסחאות לא תקינה: ${tex.slice(0, 60)}`);
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

function blockToMdast(n: DocNode, source: (ref: unknown) => string): RootContent {
  const children = () => (n.content ?? []).map((c) => blockToMdast(c, source)) as never[];
  const inline = () => inlineToMdast(n.content ?? [], source);
  switch (n.type) {
    case "paragraph":
      return { type: "paragraph", children: inline() };
    case "heading": {
      const level = Number(n.attrs?.level);
      if (![2, 3, 4].includes(level)) refuse();
      return { type: "heading", depth: level as 2 | 3 | 4, children: inline() };
    }
    case "horizontalRule":
      return { type: "thematicBreak" };
    case "mathBlock":
      return { type: "math", value: checkTex(n.attrs?.tex) } as RootContent;
    case "blockquote":
      return { type: "blockquote", children: children() };
    case "bulletList":
    case "orderedList": {
      const start = Number(n.attrs?.start ?? 1);
      if (!Number.isInteger(start) || start < 0 || start > 9999) refuse();
      return {
        type: "list",
        ordered: n.type === "orderedList",
        ...(n.type === "orderedList" && { start }),
        spread: false,
        children: (n.content ?? []).map((item) => {
          if (item.type !== "listItem") refuse();
          return { type: "listItem", spread: false, children: (item.content ?? []).map((c) => blockToMdast(c, source)) as never[] };
        }),
      };
    }
    case "table": {
      if (n.attrs?.rich) refuse("טבלה מעוצבת יכולה לעמוד בפני עצמה או בתוך תיבה, ולא בתוך רשימה או ציטוט.");
      const rows = n.content ?? [];
      return {
        type: "table",
        align: (rows[0]?.content ?? []).map((c) => c.attrs?.align ?? null) as never[],
        children: rows.map((row) => ({
          type: "tableRow",
          children: (row.content ?? []).map((cell) => ({ type: "tableCell", children: inlineToMdast(cell.content?.[0]?.content ?? [], source) })),
        })),
      };
    }
    default:
      return refuse();
  }
}

function blockSource(n: DocNode, source: (ref: unknown) => string): string {
  if (n.type === "locked") return source(n.attrs?.ref);
  if (n.type === "media") {
    const attrs = n.attrs ?? {};
    if (!isMedia(attrs)) refuse("אחד מקובצי המדיה לא נמצא בספרייה.");
    const line = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
    return `<Media ${MEDIA_ATTRS.filter((k) => line(attrs[k])).map((k) => `${k}="${escapeAttr(line(attrs[k]))}"`).join(" ")} />`;
  }
  if (n.type === "regQuote") {
    const a = n.attrs as Record<(typeof QUOTE_ATTRS)[number], string>;
    if (!quoteParagraphs(a.doc, a.quote)) refuse("אחד הציטוטים מהתקנות אינו זהה לנוסח שבמאגר, ולכן לא נשמר דבר.");
    if (!getLegislationEntry(a.doc) || !/^[\dא-ת]{0,8}$/.test(a.section) || !/^[\d.]{0,10}$/.test(a.verified) || a.reg.length > 80) refuse();
    // as text with escapes where a plain attribute would need entities, which the check of the quotes does not read
    const value = (v: string) => (/["&\n\\]/.test(v) ? `{${JSON.stringify(v)}}` : `"${v}"`);
    return `<RegQuote\n${QUOTE_ATTRS.filter((k) => a[k]).map((k) => `  ${k}=${value(a[k])}\n`).join("")}/>`;
  }
  if (n.type === "table" && n.attrs?.rich) return tableSource(n, source);
  if (n.type === "callout") {
    const type = String(n.attrs?.type);
    if (!CALLOUT_TYPES.includes(type)) refuse();
    return `<Callout type="${type}">\n\n${(n.content ?? []).map((c) => blockSource(c, source)).join("\n\n")}\n\n</Callout>`;
  }
  // a paragraph that opens with these words would be read as code
  return stringify([blockToMdast(n, source)]).replace(/^(i(?=mport\b)|e(?=xport\b))/, (c) => `&#x${c.charCodeAt(0).toString(16)};`);
}

function tableSource(n: DocNode, source: (ref: unknown) => string): string {
  const { options, widths } = n.attrs as { options: string; widths: string };
  const rows = n.content ?? [];
  const placed = placeCells(rows.map((row) => row.content!.map((c) => toSpan(c.attrs?.colspan, c.attrs?.rowspan))));
  if (!placed.whole) refuse("באחת הטבלאות התאים לא מסתדרים בשורות ובעמודות. אפשר לפצל את התאים הממוזגים ולמזג שוב.");
  const cell = (c: DocNode) => {
    const { colspan, rowspan, align } = c.attrs as { colspan: number; rowspan: number; align: string | null };
    if ((c.content ?? []).some((b) => !CELL_BLOCKS.includes(b.type))) refuse("בתא של טבלה אפשר לשים טקסט, רשימות ונוסחאות בלבד.");
    const attrs = `${colspan > 1 ? ` colSpan="${colspan}"` : ""}${rowspan > 1 ? ` rowSpan="${rowspan}"` : ""}${align ? ` align="${align}"` : ""}`;
    const text = (c.content ?? []).map((b) => (b.type === "paragraph" && !b.content?.length ? "" : blockSource(b, source))).filter(Boolean).join("\n\n");
    return `<Cell${attrs}>\n${text && `\n${text}\n\n`}</Cell>`;
  };
  return `<Table options="${options}"${widths && ` widths="${widths}"`}>\n${rows.map((row) => `<Row>\n${row.content!.map(cell).join("\n")}\n</Row>`).join("\n")}\n</Table>`;
}

/**
 * Formulas and quotes were locked pieces once, and a text that waits in the owner's browser from then still refers to
 * them so. What each of those references is today.
 */
function formerPieces(texts: readonly string[]): Map<string, DocNode> {
  const out = new Map<string, DocNode>();
  const walk = (source: string, n: RootContent | Root) => {
    if (n.type === "inlineMath") out.set(refOf(sliceOf(source, n)), { type: "mathInline", attrs: { tex: n.value } });
    else if (n.type === "math" || (n.type === "mdxJsxFlowElement" && n.name === "RegQuote")) {
      const block = toDoc(sliceOf(source, n)).doc.content?.[0];
      if (block && block.type !== "locked") out.set(refOf(sliceOf(source, n)), block);
    } else if ("children" in n) for (const c of n.children) walk(source, c as RootContent);
  };
  for (const text of texts) walk(text, parse(text));
  return out;
}
function today(n: DocNode, former: ReadonlyMap<string, DocNode>): DocNode {
  const now = n.type === "chip" || n.type === "locked" ? former.get(String(n.attrs?.ref)) : undefined;
  if (now) return { ...now, ...(n.marks && { marks: n.marks }) };
  return n.content ? { ...n, content: n.content.map((c) => today(c, former)) } : n;
}

const plain = (n: DocNode): string => (n.text ?? "") + (n.content ?? []).map(plain).join(" ");

/**
 * The MDX of a document that came from the editor. `known` are the texts that its references may point into: the
 * version it was opened from, the repository's and the draft. Untouched blocks are copied from `current` as they are.
 */
export function fromDoc(doc: DocNode, current: string, known: readonly string[]): string {
  const pieces = new Map<string, string>();
  const untouched = new Map<string, string>();
  for (const text of [...known, current]) {
    for (const p of toDoc(text).pieces) pieces.set(p.ref, p.source);
    for (const b of splitBlocks(text)) untouched.set(JSON.stringify(toDoc(b).doc.content![0]), b);
  }
  const source = (ref: unknown) => pieces.get(String(ref)) ?? refuse("אחד הרכיבים בעמוד השתנה בינתיים. צריך לרענן את העמוד ולנסות שוב.");

  const blocks: DocNode[] = [];
  const isKept = (n: DocNode) => untouched.has(JSON.stringify(n));
  for (const n of clean(today(doc, formerPieces([...known, current]))).content ?? []) {
    const last = blocks.at(-1);
    if (last && isList(n) && last.type === n.type && !(isKept(last) && isKept(n))) blocks[blocks.length - 1] = joined(last, n);
    else blocks.push(n);
  }
  const out = blocks.map((written) => {
    const block = clean(forTable(written));
    const kept = untouched.get(JSON.stringify(block));
    if (kept !== undefined) return kept;
    const text = blockSource(block, source);
    // the check that matters: read back, the source is this block and nothing more
    let again: DocNode[] = [];
    try {
      again = toDoc(text).doc.content ?? [];
    } catch {
      // not MDX at all
    }
    if (again.length !== 1 || !same(again[0]!, block)) {
      refuse(`לא הצלחנו לשמור את הקטע "${plain(block).trim().slice(0, 60)}". אפשר לנסות לכתוב אותו קצת אחרת.`);
    }
    return text;
  });
  const result = out.join("\n\n");
  // and the whole page still parses, into the same number of blocks
  if (splitBlocks(result).length !== out.length) refuse("לא הצלחנו לשמור את העמוד. אפשר לנסות להפריד בין הקטעים.");
  return `${result}\n`;
}

/** A pasted table can have rows that are shorter than others; they are filled up. */
function forTable(n: DocNode): DocNode {
  if (n.type !== "table") return n.content ? { ...n, content: n.content.map(forTable) } : n;
  const rows = (n.content ?? []).filter((row) => row.content?.length);
  const joined = rows.some((row) => row.content!.some((c) => Number(c.attrs?.colspan ?? 1) > 1 || Number(c.attrs?.rowspan ?? 1) > 1));
  const width = Math.max(0, ...rows.map((row) => row.content!.length));
  const empty = (): DocNode => ({ type: "tableCell", content: [{ type: "paragraph" }] });
  return { ...n, content: joined ? rows : rows.map((row) => ({ ...row, content: [...row.content!, ...Array.from({ length: width - row.content!.length }, empty)] })) };
}

/* ───────────── Sections ───────────── */

export type SectionChange = { type: "rename"; text: string } | { type: "remove" } | { type: "move"; to: number };

const plainText = (node: { value?: string; children?: unknown[] }): string => node.value ?? (node.children ?? []).map((c) => plainText(c as never)).join("");

/** The sections of a text: a main heading (h2) and what follows it up to the next one. In the order of lib/headings.ts. */
function sectionsOf(source: string) {
  const { children } = parse(source);
  const heads = children.flatMap((node) => (node.type === "heading" && node.depth === 2 && oneLine(plainText(node)) ? [node] : []));
  return heads.map((node, i) => ({
    text: oneLine(plainText(node)),
    plain: node.children.every((c) => c.type === "text"),
    start: node.position!.start.offset!,
    headEnd: node.position!.end.offset!,
    end: heads[i + 1]?.position?.start.offset ?? source.length,
  }));
}

/**
 * Renames, removes or moves one section, and leaves the source of everything else as it is. `name` is the heading the
 * owner saw at that place; null when another one stands there now.
 */
export function changeSection(source: string, index: number, name: string, change: SectionChange): string | null {
  const sections = sectionsOf(source);
  const section = sections[index];
  if (!section || section.text !== oneLine(name)) return null;
  const join = (parts: string[]) => `${parts.map((p) => p.trim()).filter(Boolean).join("\n\n")}\n`;
  if (change.type === "rename") {
    const text = oneLine(change.text);
    if (!text) throw new DocError("אי אפשר להשאיר כותרת ריקה");
    if (!section.plain) throw new DocError("בכותרת הזאת יש עיצוב או נוסחה. עורכים אותה בעורך התוכן.");
    const head = stringify([{ type: "heading", depth: 2, children: [{ type: "text", value: text }] }]);
    const made = source.slice(0, section.start) + head + source.slice(section.headEnd);
    const after = sectionsOf(made);
    if (after.length !== sections.length || after[index]!.text !== text || !after[index]!.plain) throw new DocError("אי אפשר לשמור את הכותרת הזאת כמו שהיא. עורכים אותה בעורך התוכן.");
    return made;
  }
  const intro = source.slice(0, sections[0]!.start);
  const parts = sections.map((s) => source.slice(s.start, s.end));
  const [moved] = parts.splice(index, 1);
  if (change.type === "move") {
    if (change.to < 0 || change.to > parts.length) return null;
    parts.splice(change.to, 0, moved!);
  }
  return join([intro, ...parts]);
}

/* ───────────── When the repository moved on ───────────── */

export interface BodyConflict {
  mine: string;
  theirs: string;
}

/**
 * The owner's text and the repository's, joined block by block over the version the owner started from. Where both
 * changed the same place the repository's version shows, and the owner's waits in `conflicts` until they choose.
 */
export function mergeBody(mine: string, base: string, theirs: string, keep?: readonly ("mine" | "theirs")[]): { text: string; conflicts: BodyConflict[] } {
  if (mine.trim() === theirs.trim()) return { text: theirs, conflicts: [] };
  if (base.trim() === theirs.trim()) return { text: mine, conflicts: [] };
  const conflicts: BodyConflict[] = [];
  const out: string[] = [];
  for (const region of diff3Merge(splitBlocks(mine), splitBlocks(base), splitBlocks(theirs), { excludeFalseConflicts: true })) {
    if (region.ok) out.push(...region.ok);
    else if (region.conflict) {
      const { a, b } = region.conflict;
      out.push(...(keep?.[conflicts.length] === "mine" ? a : b));
      conflicts.push({ mine: a.join("\n\n"), theirs: b.join("\n\n") });
    }
  }
  return { text: `${out.join("\n\n")}\n`, conflicts };
}

/* ───────────── Rendering ───────────── */

const LITERAL = new Set(["Program", "ExpressionStatement", "ArrayExpression", "ObjectExpression", "Property", "Literal", "Identifier", "UnaryExpression"]);

function onlyLiterals(node: unknown): boolean {
  if (Array.isArray(node)) return node.every(onlyLiterals);
  if (!node || typeof node !== "object") return true;
  const n = node as Record<string, unknown>;
  if (typeof n.type === "string") {
    if (!LITERAL.has(n.type)) return false;
    if (n.type === "Property" && (n.computed || n.shorthand || (n.key as { name?: string }).name === "__proto__")) return false;
    // a bare name is a variable, except as the key of a property and for `undefined`
    if (n.type === "Property") return onlyLiterals(n.value);
    if (n.type === "Identifier") return n.name === "undefined";
  }
  return Object.entries(n).every(([k, v]) => k === "loc" || k === "range" || onlyLiterals(v));
}

/** A remark plugin that lets content hold components and literal values, and no other code. */
export function remarkNoCode() {
  return (tree: Root) => {
    const visit = (node: { type: string; children?: unknown[]; attributes?: MdxJsxAttribute[]; data?: { estree?: unknown } }) => {
      if (node.type === "mdxjsEsm") throw new Error("Content may not import or export");
      if (/^mdx(Flow|Text)Expression$/.test(node.type) && !onlyLiterals(node.data?.estree)) throw new Error("Content may not run code");
      for (const a of node.attributes ?? []) {
        if (a.type !== "mdxJsxAttribute") throw new Error("Content may not spread attributes");
        const value = a.value as string | null | undefined | { data?: { estree?: unknown } };
        if (value && typeof value === "object" && !onlyLiterals(value.data?.estree)) throw new Error("Content may not run code");
      }
      for (const c of node.children ?? []) visit(c as never);
    };
    visit(tree as never);
  };
}
