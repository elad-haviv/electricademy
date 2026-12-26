import { EXCERPT_MAX, FORMULA, PLACE_MAX } from "@/lib/feedback/labels";
import type { Marked } from "./ReportForm";

/** Not the content: the tools and the lists around it, and whatever is being typed. */
const OUTSIDE = "nav, button, input, textarea, select, form, dialog, [contenteditable='true'], [data-reading-aside]";
const elementOf = (n: Node | null) => (n instanceof Element ? n : (n?.parentElement ?? null));

/** What is marked in the content above `row`, with the nearest heading before it, or null. */
export function readMarked(row: HTMLElement): { marked: Marked; rect: DOMRect } | null {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0).cloneRange();
  const main = document.getElementById("main");
  // three clicks mark a paragraph up to the start of the next one, which may be a tool
  if (range.endOffset === 0 && range.endContainer !== range.startContainer) {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    texts.currentNode = range.endContainer;
    let last = texts.previousNode();
    while (last && !last.textContent?.trim()) last = texts.previousNode();
    if (last && range.comparePoint(last, 0) >= 0) range.setEnd(last, last.textContent!.length);
  }
  const inside = (n: Node) => main?.contains(n) && row.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING && !elementOf(n)?.closest(OUTSIDE);
  if (!inside(range.startContainer) || !inside(range.endContainer)) return null;
  const excerpt = textOf(s, range).slice(0, EXCERPT_MAX).trim();
  if (excerpt.length < 2) return null;

  let near: Element | null = null;
  for (const h of main!.querySelectorAll("h2, h3, .law-section[id]")) {
    if (!(h.contains(range.startContainer) || h.compareDocumentPosition(range.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
    near = h;
  }
  const place = near?.matches(".law-section") ? [...near.querySelectorAll(".law-section-number, .law-section-title")].map((e) => e.textContent).join(" ") : near?.textContent;
  return {
    marked: { excerpt, place: place?.replace(/\s+/g, " ").trim().slice(0, PLACE_MAX) || undefined, spot: near?.id || undefined },
    rect: range.getBoundingClientRect(),
  };
}

/** The words of a selection. A formula is on the page twice, for the eye and for a screen reader; here it is once, as it looks. */
function textOf(s: Selection, range: Range): string {
  const part = range.cloneContents();
  if (!part.querySelector(".katex")) return s.toString().replace(/\n{2,}/g, "\n");
  for (const k of part.querySelectorAll(".katex")) k.replaceWith(FORMULA + (k.querySelector(".katex-html") ?? k).textContent + FORMULA);
  for (const block of part.querySelectorAll("p, li, h2, h3, tr, blockquote")) block.append("\n");
  return (part.textContent ?? "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n");
}
