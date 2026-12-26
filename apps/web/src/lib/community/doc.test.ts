import { describe, expect, it } from "vitest";
import { cleanDoc, CommunityError, docText, linksOf, mentionsOf, privateDetail, quotesOf, saysThat, snippet, textToDoc } from "./doc";
import { relativeDate } from "./labels";
import { checkName } from "./names";

const p = (...content: unknown[]) => ({ type: "paragraph", content });
const t = (text: string, ...marks: unknown[]) => ({ type: "text", text, marks });
const doc = (...content: unknown[]) => ({ type: "doc", content });

describe("cleanDoc", () => {
  it("keeps what the editor can write", () => {
    const raw = doc(p(t("שלום ", { type: "bold" }), { type: "mention", attrs: { id: "u1", label: "דנה" } }), { type: "bulletList", content: [{ type: "listItem", content: [p(t("אחת"))] }] }, { type: "blockquote", content: [p(t("תקנה 5"))] });
    const clean = cleanDoc(raw);
    expect(docText(clean)).toBe("שלום @דנה\nאחת\nתקנה 5");
    expect(mentionsOf(clean)).toEqual(["u1"]);
  });
  it("drops unknown nodes, marks and attributes", () => {
    const clean = cleanDoc(doc({ type: "image", attrs: { src: "x" } }, { type: "heading", content: [t("כותרת")] }, { ...p({ ...t("טקסט", { type: "code" }), onclick: "x" }), attrs: { style: "x" } }));
    expect(clean).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "טקסט" }] }] });
  });
  it("keeps only web links", () => {
    const link = (href: string) => t("קישור", { type: "link", attrs: { href } });
    expect(linksOf(cleanDoc(doc(p(link("javascript:alert(1)"), link("https://example.com/a"), link("data:text/html,x"), link("//evil.example")))))).toEqual(["https://example.com/a"]);
  });
  it("never takes the name of a quoted person from the sender", () => {
    const [q] = quotesOf(cleanDoc(doc({ type: "quote", attrs: { post: 3, name: "מנהל האתר", text: "אמרתי" } })));
    expect(q!.attrs).toEqual({ post: 3, name: "", text: "אמרתי" });
  });
  it("leaves quotes out of the writer's words", () => {
    expect(docText(cleanDoc(doc({ type: "quote", attrs: { post: 0, name: "", text: "של אחר" } }, p(t("שלי")))))).toBe("שלי");
  });
  it("refuses a message that is too long or too deep", () => {
    expect(() => cleanDoc(doc(p(t("א".repeat(10_001)))))).toThrow(CommunityError);
    let deep: unknown = p(t("א"));
    for (let i = 0; i < 12; i++) deep = { type: "bulletList", content: [{ type: "listItem", content: [deep] }] };
    expect(() => cleanDoc(doc(deep))).toThrow(CommunityError);
  });
  it("survives anything", () => {
    for (const raw of [null, 1, "x", [], {}, doc(null, 5, { type: "paragraph", content: "x" }), doc({ type: "quote" }), doc(p({ type: "text", text: 5 }, { type: "text", text: "a", marks: [null, 3] }))]) expect(() => cleanDoc(raw)).not.toThrow();
  });
  it("trims empty paragraphs and direction overrides", () => {
    expect(docText(cleanDoc(doc(p(), p(t("א\u202Eב")), p(t("  ")), p())))).toBe("אב");
  });
});

it("reads messages from before the editor", () => {
  expect(docText(textToDoc("שורה\nעוד\n\nפסקה"))).toBe("שורה\nעוד\nפסקה");
});

it("starts a search excerpt at a word", () => {
  const text = `${"מילה ארוכה ".repeat(20)}מחפשים מפסק כאן`;
  expect(snippet(text, "מפסק")).toMatch(/^…(מילה|ארוכה) /);
  expect(snippet("מפסק קצר", "מפסק")).toBe("מפסק קצר");
});

it("finds a quote whatever the line breaks", () => {
  expect(saysThat("אחת שתיים\nשלוש", "שתיים  שלוש")).toBe(true);
  expect(saysThat("אחת שתיים", "שלוש")).toBe(false);
});

it("notices private details and leaves electrical numbers alone", () => {
  expect(privateDetail("חייגו 052-1234567")).toBe("phone");
  expect(privateDetail("+972 52 123 4567")).toBe("phone");
  expect(privateDetail("me@example.com")).toBe("email");
  for (const s of ["400V 0.05 70 mm² 1525", "cosφ = 0.8512345678", "זרם 023 A", "ת״י 61439-1"]) expect(privateDetail(s)).toBeNull();
});

it("cuts a snippet around the match", () => {
  expect(snippet(`${"א ".repeat(100)}מפסק${" ב".repeat(100)}`, "מפסק", 10)).toMatch(/^….*מפסק.*…$/);
});

it("says when", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  expect(relativeDate(new Date("2026-12-26T11:59:40Z"), now)).toBe("עכשיו");
  expect(relativeDate(new Date("2026-12-26T10:00:00Z"), now)).toBe("לפני שעתיים");
  expect(relativeDate(new Date("2026-12-01T10:00:00Z"), now)).toContain("2026");
});

describe("checkName", () => {
  it("accepts ordinary names", () => {
    for (const n of ["דנה", "Dana K.", "ג'וני 2", "יוסי־כהן".replace("־", "-")]) expect(checkName(` ${n} `)).toEqual({ name: n });
  });
  it("refuses names that pose as the site, or are not names", () => {
    for (const n of ["מנהל האתר", "Electricademy", "א", "12", "a<b>", "x".repeat(31), "דנה\u202Eאב"]) expect(checkName(n)).toHaveProperty("error");
    expect(checkName("צוות Electricademy", true)).toHaveProperty("name");
  });
});
