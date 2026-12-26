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
import { isImageSrc } from "./keys";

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
  /** Component name, or "math" / "text". */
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
    const name = "name" in node && typeof node.name === "string" ? node.name : /math/i.test(node.type) ? "math" : "text";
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
        throw new Unsupported();
      }
      default:
        throw new Unsupported();
    }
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
    else out.push({ type: n.type, attrs: { ref: n.attrs?.ref }, ...(marks.length && { marks }) });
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
  tableHeader: ["align"],
  tableCell: ["align"],
  callout: ["type"],
  media: [...MEDIA_ATTRS],
  locked: ["ref"],
};

/** Without what carries no meaning, so that two documents that say the same are equal. */
function clean(n: DocNode): DocNode {
  const attrs = Object.fromEntries((KEPT_ATTRS[n.type] ?? []).map((k) => [k, n.attrs?.[k] ?? (k === "start" ? 1 : k === "align" ? null : "")]));
  const isText = n.type === "paragraph" || n.type === "heading";
  let content = isText ? cleanInline(n.content ?? []) : (n.content ?? []).map(clean);
  // an empty paragraph shows nothing; a cell and a list item always hold one
  if (!isText && !["tableCell", "tableHeader", "listItem", "tableRow", "table"].includes(n.type)) {
    content = content.filter((c) => !((c.type === "paragraph" || c.type === "heading") && !c.content?.length));
  }
  return { type: n.type, ...(Object.keys(attrs).length && { attrs }), ...(content.length && { content }) };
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
      const rows = n.content ?? [];
      const align = (rows[0]?.content ?? []).map((c) => (["left", "right", "center"].includes(String(c.attrs?.align)) ? c.attrs!.align : null)) as never[];
      return {
        type: "table",
        align,
        children: rows.map((row) => ({
          type: "tableRow",
          children: (row.content ?? []).map((cell) => {
            if ((cell.content ?? []).some((c) => c.type !== "paragraph")) refuse("בתא של טבלה אפשר לכתוב רק טקסט.");
            const parts = (cell.content ?? []).filter((c) => c.content?.length);
            // several paragraphs in one cell become one line
            const joined = parts.flatMap((p, i) => (i ? [{ type: "text", text: " " }, ...p.content!] : p.content!));
            if (joined.some((c) => c.type === "hardBreak")) refuse("בתא של טבלה אי אפשר לרדת שורה.");
            return { type: "tableCell", children: inlineToMdast(joined, source) };
          }),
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
  if (n.type === "callout") {
    const type = String(n.attrs?.type);
    if (!CALLOUT_TYPES.includes(type)) refuse();
    return `<Callout type="${type}">\n\n${(n.content ?? []).map((c) => blockSource(c, source)).join("\n\n")}\n\n</Callout>`;
  }
  // a paragraph that opens with these words would be read as code
  return stringify([blockToMdast(n, source)]).replace(/^(i(?=mport\b)|e(?=xport\b))/, (c) => `&#x${c.charCodeAt(0).toString(16)};`);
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

  const blocks = clean(doc).content ?? [];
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

/**
 * As a table is written: a first row of headings, one paragraph in a cell, every row as wide as the widest, and
 * alignment by column. A table that was pasted, or a list inside a cell, becomes that.
 */
function forTable(n: DocNode): DocNode {
  if (n.type !== "table") return n.content ? { ...n, content: n.content.map(forTable) } : n;
  const rows = (n.content ?? []).filter((row) => row.content?.length);
  const head = rows[0]?.content ?? [];
  const width = Math.max(0, ...rows.map((row) => row.content!.length));
  const lines = (x: DocNode): DocNode[] => (x.type === "paragraph" || x.type === "heading" ? (x.content?.length ? [x] : []) : (x.content ?? []).flatMap(lines));
  return {
    ...n,
    content: rows.map((row, r) => ({
      ...row,
      content: Array.from({ length: width }, (_, c) => ({
        type: r === 0 ? "tableHeader" : "tableCell",
        attrs: { align: head[c]?.attrs?.align ?? null },
        content: [
          {
            type: "paragraph",
            content: (row.content![c]?.content ?? []).flatMap(lines).flatMap((p, i) => (i ? [{ type: "text", text: " " }, ...p.content!] : p.content!)),
          },
        ],
      })),
    })),
  };
}

/* ───────────── Sections ───────────── */

export type SectionChange = { type: "rename"; text: string } | { type: "remove" } | { type: "move"; to: number };

const plainText = (node: { value?: string; children?: unknown[] }): string => node.value ?? (node.children ?? []).map((c) => plainText(c as never)).join("");
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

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
