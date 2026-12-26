import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/visibility", () => ({
  canView: async (item: { public?: boolean }) => item.public === true,
  canViewLesson: async (path: string) => !path.startsWith("basics/hidden"),
  visibleTo: async (items: unknown[]) => items,
  seesHidden: async () => false,
}));
vi.mock("@/lib/simulators", () => ({ getSimulator: async (slug: string) => (slug === "hv-edu" ? { slug, name: "מעבדה" } : null) }));
// a site with nothing edited from inside it
vi.mock("@/lib/edits/catalog", async () => {
  const c = await import("@electricademy/content");
  const { COURSES } = await import("@/lib/courses");
  return {
    getArticle: async (slug: string) => c.getArticle(slug),
    getTrack: async (slug: string) => c.TRACKS.map((t) => ({ ...t, public: true })).find((t) => t.slug === slug),
    getTracks: async () => c.TRACKS,
    getCourse: async (slug: string) => ({ ...COURSES.find((x) => x.slug === slug)!, public: slug === "high-voltage" }),
  };
});

const { hrefToWords, inOrder } = await import("./labels");
const { findSubject } = await import("./subject");

describe("what a report is about", () => {
  it("knows every kind of content, with the exact place", async () => {
    expect(await findSubject("article:why-power-factor-matters", "sec-מה")).toMatchObject({ href: `/articles/why-power-factor-matters#${encodeURIComponent("sec-מה")}` });
    expect(await findSubject("lesson:basics/circuits/ohms-law")).toMatchObject({ href: "/tracks/basics/circuits/ohms-law" });
    expect(await findSubject("lesson:high-voltage/ch-1/s-1", "2")).toMatchObject({ href: "/tracks/high-voltage/ch-1/s-1?screen=2", place: "מסך 2" });
    expect(await findSubject("course:high-voltage", "#/ch/1/s/1/3")).toMatchObject({ href: expect.stringMatching(/#\/ch\/1\/s\/1\/3$/), place: "מסך 3" });
    expect(await findSubject("law:electricity-law")).toMatchObject({ href: "/law/electricity-law" });
    expect(await findSubject("interpretation:03-02-18")).toMatchObject({ href: "/law/interpretations/03-02-18" });
    expect(await findSubject("tool:voltage-drop")).toMatchObject({ href: "/tools/voltage-drop" });
    expect(await findSubject("sim:hv-edu")).toMatchObject({ href: "/simulators/hv-edu" });
    expect(await findSubject("exam:1")).toMatchObject({ href: "/license-exam/q/1" });
  });
  it("finds nothing that is hidden or not there", async () => {
    for (const about of ["", "article:", "article:nope", "lesson:basics/circuits/nope", "lesson:basics/circuits/ohms-law/x", "course:building-maintenance", "course:nope", "exam:999999", "exam:1e1", "sim:nope", "page:/admin", "https://example.com"]) expect(await findSubject(about), about).toBeNull();
  });
  it("does not let a place into the address when it is not one", async () => {
    expect((await findSubject("article:why-power-factor-matters", "x\" onclick"))!.href).toBe("/articles/why-power-factor-matters");
    expect((await findSubject("course:high-voltage", "javascript:alert(1)"))!.href).toBe("/courses/high-voltage");
  });
});

describe("the link to the marked words", () => {
  it("takes the start of the first line, in whole words", () => {
    expect(hrefToWords("/a", "אחת שתיים שלוש ארבע חמש שש שבע שמונה תשע\nעוד")).toBe(`/a#:~:text=${encodeURIComponent("אחת שתיים שלוש ארבע חמש שש שבע שמונה")}`);
    expect(hrefToWords("/a#sec", "מתח-זרם ועוד חצ")).toBe(`/a#sec:~:text=${encodeURIComponent("מתח")}%2D${encodeURIComponent("זרם ועוד")}`);
  });
  it("leaves the address alone when there are no words to look for", () => {
    expect(hrefToWords("/a", null)).toBe("/a");
    expect(hrefToWords("/a", "\u2060U=IR\u2060")).toBe("/a");
    expect(hrefToWords("/c#/ch/1", "מילים כאן")).toBe("/c#/ch/1");
  });
});

it("puts pages with a danger first and keeps the reports of a page together", () => {
  const r = (id: number, about: string, kind: "danger" | "typo" | null) => ({ id, about, kind });
  expect(inOrder([r(1, "a", null), r(2, "b", "typo"), r(3, "a", "typo"), r(4, "b", "danger")]).map((x) => x.id)).toEqual([2, 4, 1, 3]);
});
