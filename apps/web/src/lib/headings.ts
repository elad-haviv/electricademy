import type { Element, Nodes, Root } from "hast";

export interface Heading {
  id: string;
  text: string;
  /** Words only, with no formula, link or emphasis, so it can be typed over as it stands. */
  plain: boolean;
}

/** A text with fewer headings than this needs no contents list. */
export const MIN_HEADINGS = 3;

const textOf = (node: Nodes): string => (node.type === "text" ? node.value : "children" in node ? node.children.map((c) => textOf(c as Nodes)).join("") : "");

/**
 * Gives every main heading (h2) of a text an id and collects them for its contents list. The id comes from the
 * heading's words, so a link to it holds when headings are added around it; "sec-" keeps it clear of the page's own ids.
 * Runs before the formulas are rendered, so a formula in a heading is listed once, as its source.
 */
export function rehypeHeadings(found: Heading[]) {
  return () => (tree: Root) => {
    const used = new Map<string, number>();
    for (const node of tree.children) {
      if (node.type !== "element" || (node as Element).tagName !== "h2") continue;
      const text = textOf(node).replace(/\s+/g, " ").trim();
      if (!text) continue;
      const slug = `sec-${text.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}`;
      const n = (used.get(slug) ?? 0) + 1;
      used.set(slug, n);
      const id = n === 1 ? slug : `${slug}-${n}`;
      node.properties = { ...node.properties, id };
      found.push({ id, text, plain: (node as Element).children.every((c) => c.type === "text") });
    }
  };
}
