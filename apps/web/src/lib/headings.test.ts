import { describe, expect, it } from "vitest";
import type { Element, Root } from "hast";
import { rehypeHeadings, type Heading } from "./headings";

const el = (tagName: string, ...children: Element["children"]): Element => ({ type: "element", tagName, properties: {}, children });
const text = (value: string) => ({ type: "text" as const, value });

describe("rehypeHeadings", () => {
  it("lists the h2 headings with ids that are unique, and leaves the rest alone", () => {
    const tree: Root = {
      type: "root",
      children: [el("h2", text("כמה "), el("strong", text("זרם?"))), el("h3", text("פירוט")), el("h2", text("כמה זרם")), el("h2")],
    };
    const found: Heading[] = [];
    rehypeHeadings(found)()(tree);
    expect(found).toEqual([
      { id: "sec-כמה-זרם", text: "כמה זרם?", plain: false },
      { id: "sec-כמה-זרם-2", text: "כמה זרם", plain: true },
    ]);
    expect((tree.children[0] as Element).properties.id).toBe("sec-כמה-זרם");
    expect((tree.children[1] as Element).properties.id).toBeUndefined();
  });
});
