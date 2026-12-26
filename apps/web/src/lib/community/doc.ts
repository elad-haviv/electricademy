/**
 * A message of the community: a small document of paragraphs, lists, quotes, links and mentions. The editor's JSON is
 * never trusted: `cleanDoc` builds a new document from the pieces it knows, on the server, on every save. No HTML is
 * stored or rendered. Browser-safe.
 */
export type Mark = { type: "bold" } | { type: "link"; attrs: { href: string } };
export type Inline = { type: "text"; text: string; marks?: Mark[] } | { type: "hardBreak" } | { type: "mention"; attrs: { id: string; label: string } };
export interface Paragraph { type: "paragraph"; content?: Inline[] }
export interface List { type: "bulletList" | "orderedList"; content: { type: "listItem"; content: (Paragraph | List)[] }[] }
/** Words of another message. The person who quotes cannot change them; `post` 0 is the opening message. */
export interface Quote { type: "quote"; attrs: { post: number; name: string; text: string } }
export type Block = Paragraph | List | Quote | { type: "blockquote"; content: (Paragraph | List)[] };
export interface MessageDoc { type: "doc"; content: Block[] }

export class CommunityError extends Error {}

export const MAX_TEXT = 10_000;
const MAX_NODES = 2_000;
const MAX_DEPTH = 6;
export const MAX_MENTIONS = 5;
export const MAX_QUOTES = 10;

/** Marks that turn the direction of what follows can fake a text; the page sets directions by itself. */
const plain = (s: string) => s.replace(/[\u202A-\u202E\u2066-\u2069\u0000-\u0008\u000B-\u001F]/g, "");

export function safeHref(href: unknown): string | null {
  if (typeof href !== "string" || href.length > 2_000) return null;
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

type Raw = { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; content?: unknown; marks?: unknown };
const children = (n: Raw): Raw[] => (Array.isArray(n.content) ? n.content.filter((c): c is Raw => typeof c === "object" && c !== null) : []);

export function cleanDoc(raw: unknown): MessageDoc {
  let nodes = 0;
  const count = (depth: number) => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH) throw new CommunityError("ההודעה מורכבת מדי. נסו לפשט את העיצוב.");
  };

  function inline(n: Raw, depth: number): Inline[] {
    count(depth);
    if (n.type === "hardBreak") return [{ type: "hardBreak" }];
    if (n.type === "mention") {
      const { id, label } = n.attrs ?? {};
      return typeof id === "string" && id.length <= 100 && typeof label === "string" ? [{ type: "mention", attrs: { id, label: plain(label).slice(0, 60) } }] : [];
    }
    if (n.type !== "text" || typeof n.text !== "string") return [];
    const text = plain(n.text);
    if (!text) return [];
    const marks: Mark[] = [];
    for (const m of Array.isArray(n.marks) ? (n.marks as Raw[]) : []) {
      if (m?.type === "bold" && !marks.some((x) => x.type === "bold")) marks.push({ type: "bold" });
      const href = m?.type === "link" ? safeHref(m.attrs?.href) : null;
      if (href && !marks.some((x) => x.type === "link")) marks.push({ type: "link", attrs: { href } });
    }
    return [{ type: "text", text, ...(marks.length && { marks }) }];
  }
  function paragraph(n: Raw, depth: number): Paragraph {
    count(depth);
    const content = children(n).flatMap((c) => inline(c, depth + 1));
    return { type: "paragraph", ...(content.length && { content }) };
  }
  function flow(n: Raw, depth: number): (Paragraph | List)[] {
    return children(n).flatMap((c): (Paragraph | List)[] => {
      if (c.type === "paragraph") return [paragraph(c, depth)];
      if (c.type !== "bulletList" && c.type !== "orderedList") return [];
      count(depth);
      const items = children(c)
        .filter((i) => i.type === "listItem")
        .map((i) => ({ type: "listItem" as const, content: flow(i, depth + 1) }))
        .filter((i) => i.content.length);
      return items.length ? [{ type: c.type, content: items } as List] : [];
    });
  }
  function block(n: Raw): Block[] {
    if (n.type === "quote") {
      count(1);
      const { post, text } = n.attrs ?? {};
      if (!Number.isInteger(post) || (post as number) < 0 || typeof text !== "string") return [];
      // the name is filled in from the quoted message, never from the sender
      return [{ type: "quote", attrs: { post: post as number, name: "", text: plain(text).trim() } }];
    }
    if (n.type === "blockquote") {
      const content = flow(n, 1);
      return content.length ? [{ type: "blockquote", content }] : [];
    }
    return flow({ content: [n] }, 0);
  }

  const root = (raw ?? {}) as Raw;
  const content = children(root).flatMap(block);
  const empty = (b: Block | undefined) => b?.type === "paragraph" && !(b.content ?? []).some((c) => c.type === "mention" || (c.type === "text" && c.text.trim()));
  while (empty(content[0])) content.shift();
  while (empty(content.at(-1))) content.pop();
  const doc: MessageDoc = { type: "doc", content };
  if (docText(doc).length + quotesOf(doc).reduce((s, q) => s + q.attrs.text.length, 0) > MAX_TEXT) throw new CommunityError("ההודעה ארוכה מדי. אפשר עד 10,000 תווים.");
  return doc;
}

const inlineText = (c: Inline) => (c.type === "text" ? c.text : c.type === "mention" ? `@${c.attrs.label}` : "\n");

/** The writer's own words: without what is quoted from other messages. */
export function docText(doc: MessageDoc): string {
  const flow = (b: Paragraph | List): string =>
    b.type === "paragraph" ? (b.content ?? []).map(inlineText).join("") : b.content.map((i) => i.content.map(flow).join("\n")).join("\n");
  return doc.content
    .flatMap((b) => (b.type === "quote" ? [] : b.type === "blockquote" ? b.content.map(flow) : [flow(b)]))
    .join("\n")
    .trim();
}

/** A message from before the editor, or typed without formatting. */
export function textToDoc(text: string): MessageDoc {
  return {
    type: "doc",
    content: text.split(/\n{2,}/).map((p) => ({
      type: "paragraph",
      content: p.split("\n").flatMap((line, i): Inline[] => [...(i ? [{ type: "hardBreak" as const }] : []), ...(line ? [{ type: "text" as const, text: line }] : [])]),
    })),
  };
}
export const readDoc = (row: { doc: unknown; body: string }): MessageDoc => (row.doc as MessageDoc | null) ?? textToDoc(row.body);

export const quotesOf = (doc: MessageDoc): Quote[] => doc.content.filter((b): b is Quote => b.type === "quote");

export function mentionsOf(doc: MessageDoc): string[] {
  const found = new Set<string>();
  const walk = (n: Block | Inline | { type: "listItem"; content: (Paragraph | List)[] }) => {
    if (n.type === "mention") found.add(n.attrs.id);
    if ("content" in n) n.content?.forEach(walk);
  };
  doc.content.forEach(walk);
  return [...found];
}

export function linksOf(doc: MessageDoc): string[] {
  return [...JSON.stringify(doc).matchAll(/"href":"([^"]+)"/g)].map((m) => m[1]!);
}

/** The same words, whatever the line breaks and spaces between them. */
const words = (s: string) => s.replace(/[\u200E\u200F]/g, "").replace(/\s+/g, " ").trim();
/** Does the message (still) say this? A quote of words that were edited out or hidden is not shown. */
export const saysThat = (source: string, quote: string) => words(source).includes(words(quote));

/** A phone number or an e-mail address, which everyone would see. */
export function privateDetail(text: string): "phone" | "email" | null {
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) return "email";
  return /(?<![\d.,])(?:\+972[- ]?|0)(?:5\d|7\d|[23489])[- ]?\d{3}[- ]?\d{4}(?!\d)/.test(text) ? "phone" : null;
}

/** The words around the first match, for the search results. */
export function snippet(text: string, query: string, around = 70): string {
  const flat = words(text);
  const at = flat.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return flat.slice(0, around * 2);
  // from the start of a word
  const from = at <= around ? 0 : Math.min(at, flat.indexOf(" ", at - around) + 1);
  return `${from > 0 ? "…" : ""}${flat.slice(from, at + query.length + around)}${at + query.length + around < flat.length ? "…" : ""}`;
}
