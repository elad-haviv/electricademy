import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COURSE_OUTLINES, TRACKS } from "@electricademy/content";
import { COURSES } from ".";
import { emptyState } from "./progress";
import { COURSE_TOOLS, doneLessons, dueCards, hashOf, lastPlace, placeHref, placeOf, toolTitle } from "./trackPlaces";

const tracks = TRACKS.filter((t) => t.course);

describe.each(tracks)("$slug track", (track) => {
  const course = COURSES.find((c) => c.slug === track.course)!;
  const app = path.join(import.meta.dirname, "../../../../../content/courses", course.slug);

  it("lists the same chapters as the course", () => {
    const chapters = track.modules.filter((m) => m.slug !== "finish");
    expect(chapters.map((m) => m.title)).toEqual(course.chapters.map((c) => c.title));
    expect(chapters.map((m) => m.lessons.length)).toEqual(course.chapters.map((c) => c.segments + c.practices + 1));
    expect(track.modules.filter((m) => m.part).map((m) => m.part)).toEqual([...course.parts.map((p) => p.title), "סיום"]);
  });

  it("has the titles of the course's current version (run scripts/course-track-outline.mjs)", () => {
    const version = /COURSE\.version = "(\w+)"/.exec(readFileSync(path.join(app, "content/manifest.js"), "utf8"))?.[1];
    expect(COURSE_OUTLINES[track.course!].version).toBe(version);
  });

  it("is not public before the course is, or its lessons would be a 404", () => {
    if (track.public) expect(course.public).toBe(true);
  });

  it("finds its way from every page to the course and back", () => {
    const pages = [
      ...track.modules.flatMap((m) => m.lessons.map((l) => ({ module: m.slug, lesson: l.slug }))),
      ...[...Object.keys(COURSE_TOOLS), "case", "chapter-3", "cards-12"].map((lesson) => ({ module: "tools", lesson })),
    ];
    for (const page of pages) expect(placeOf(course.slug, hashOf(course.slug, page)!), JSON.stringify(page)).toMatchObject(page);
  });

  it("has a page for every route of the course, but its home, chapter list and printed record", () => {
    const js = ["lesson", "practice", "quiz", "cards", "pages"].map((f) => readFileSync(path.join(app, `js/${f}.js`), "utf8")).join("\n");
    const routes = [...js.matchAll(/C\.route\("([^"]+)"/g)].map((m) => m[1]!);
    expect(routes.length).toBeGreaterThan(14);
    const without = routes.filter((r) => !placeOf(course.slug, `#${r.replace(/:\w+/g, "1")}`));
    expect(without.sort()).toEqual(["/", "/certificate", "/chapters"]);
  });
});

describe("places", () => {
  it("keeps the screen, and ignores the query of a repeated quiz", () => {
    expect(placeOf("high-voltage", "#/ch/3/s/2/4")).toEqual({ module: "ch-3", lesson: "s-2", screen: 4 });
    expect(hashOf("high-voltage", { module: "ch-3", lesson: "s-2", screen: 4 })).toBe("#/ch/3/s/2/4");
    expect(placeOf("high-voltage", "#/ch/3/quiz?retry=1&t=5")).toEqual({ module: "ch-3", lesson: "quiz" });
    expect(placeHref("x", { module: "ch-3", lesson: "s-2", screen: 1 })).toBe("/tracks/x/ch-3/s-2");
    expect(placeHref("x", { module: "ch-3", lesson: "s-2", screen: 4 })).toBe("/tracks/x/ch-3/s-2?screen=4");
  });
  it("knows no page that is not there", () => {
    for (const lesson of ["x", "constructor", "chapter-", "s-1"]) expect(hashOf("high-voltage", { module: "tools", lesson })).toBeNull();
    expect(toolTitle("high-voltage", [{ slug: "ch-1", title: "א" }], "chapter-2")).toBeNull();
    expect(toolTitle("high-voltage", [{ slug: "ch-1", title: "א" }], "cards-1")).toBe("כרטיסיות: א");
  });
});

describe("progress", () => {
  const modules = [{ slug: "ch-1", lessons: [{ slug: "s-1" }, { slug: "s-2" }, { slug: "p-1" }, { slug: "quiz" }] }, { slug: "finish", lessons: [{ slug: "final" }] }];
  it("follows the rules of the course", () => {
    const state = { ...emptyState(1), segDone: { "1.2": 5 }, practice: { "1-0": 5 }, quiz: { "1": { best: 79, attempts: 1 } }, final: { best: 75, attempts: 1 } };
    expect([...doneLessons(state, modules)]).toEqual(["ch-1/s-2", "ch-1/p-1", "finish/final"]);
    expect([...doneLessons(state, modules, 80)]).toEqual(["ch-1/s-2", "ch-1/p-1"]);
    expect(doneLessons({ ...state, quiz: { "1": { best: 80, attempts: 2 } } }, modules).has("ch-1/quiz")).toBe(true);
    expect(doneLessons(null, modules).size).toBe(0);
  });
  it("knows where the learner stopped, and which cards are due", () => {
    expect(lastPlace({ last: { ch: 4, seg: 1, scr: 2, t: 1 } })).toEqual({ module: "ch-4", lesson: "s-2", screen: 3 });
    const now = Date.UTC(2026, 11, 25, 23); // already the 26th in Israel
    const day = Date.UTC(2026, 11, 26) / 86_400_000;
    const card = (due: number) => ({ box: 1, due, seen: 1 });
    expect(dueCards({ cards: { a: card(day), b: card(day + 1), c: card(day - 3) } }, now)).toBe(2);
  });
});
