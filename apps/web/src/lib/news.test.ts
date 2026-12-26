import { describe, expect, it } from "vitest";
import { GRACE_MS, type News, newsNotice, planNews, type Published, type Seen } from "./news";

const at = new Date("2026-12-26T10:00:00Z");
const old = new Date(at.getTime() - GRACE_MS);
const told = (key: string): Seen => ({ key, since: old, toldAt: old });
const waits = (key: string, since = old): Seen => ({ key, since, toldAt: null });
const news = (o: Record<string, Partial<Published>>): News => new Map(Object.entries(o).map(([k, p]) => [k, { title: k, href: `/${k}`, ...p }]));

describe("planNews", () => {
  it("waits before it tells, and forgets what was taken back", () => {
    const now = news({ "article:a": {}, "article:b": {}, "article:c": {} });
    const plan = planNews(now, [waits("article:a"), waits("article:b", at), waits("article:gone")], at);
    expect(plan).toMatchObject({ add: ["article:c"], forget: ["article:gone"], articles: ["article:a"], told: ["article:a"] });
  });
  it("tells once, also when something was hidden and published again", () => {
    expect(planNews(news({ "article:a": {} }), [told("article:a")], at)).toMatchObject({ add: [], told: [], articles: [] });
    expect(planNews(news({}), [told("article:a")], at).forget).toEqual([]);
  });
  it("tells a new track without its lessons", () => {
    const plan = planNews(news({ "track:t": {}, "lesson:t/m/1": { of: "track:t" }, "lesson:t/m/2": { of: "track:t" } }), [waits("track:t"), waits("lesson:t/m/1"), waits("lesson:t/m/2", at)], at);
    expect(plan.courses).toEqual(["track:t"]);
    expect(plan.lessons.size).toBe(0);
    expect(plan.told.sort()).toEqual(["lesson:t/m/1", "lesson:t/m/2", "track:t"]);
  });
  it("gathers the new lessons of a track that was there", () => {
    const now = news({ "track:t": {}, "lesson:t/m/1": { of: "track:t" }, "lesson:t/m/2": { of: "track:t" }, "lesson:t/m/3": { of: "track:t" } });
    const plan = planNews(now, [told("track:t"), told("lesson:t/m/1"), waits("lesson:t/m/2"), waits("lesson:t/m/3")], at);
    expect([...plan.lessons]).toEqual([["track:t", ["lesson:t/m/2", "lesson:t/m/3"]]]);
    expect(plan.courses).toEqual([]);
  });
  it("tells a course and its track as one", () => {
    const now = news({ "track:c": { twin: "course:c" }, "course:c": { twin: "track:c" }, "lesson:c/m/1": { of: "track:c" } });
    const both = planNews(now, [waits("track:c"), waits("course:c"), waits("lesson:c/m/1")], at);
    expect(both.courses).toEqual(["track:c"]);
    expect(both.told).toHaveLength(3);
    const later = planNews(now, [waits("track:c"), told("course:c"), waits("lesson:c/m/1")], at);
    expect(later.courses).toEqual([]);
    expect(later.lessons.size).toBe(0);
    expect(later.told).toHaveLength(2);
  });
});

describe("newsNotice", () => {
  const now = news({ "article:a": { title: "א", summary: "על א" }, "article:b": { title: "ב" }, "track:t": { title: "מסלול", href: "/tracks/t" }, "lesson:t/m/1": { title: "שיעור", href: "/tracks/t/m/1", of: "track:t" } });
  it("leads to the one thing, or to the list", () => {
    expect(newsNotice("new-article", null, ["article:a"], now)).toEqual({ words: { lead: "מאמר חדש:", name: "א" }, href: "/article:a", excerpt: "על א" });
    expect(newsNotice("new-article", null, ["article:a", "article:b", "article:a"], now)).toEqual({ words: { lead: "2 מאמרים חדשים", name: null }, href: "/articles", excerpt: "א · ב" });
    expect(newsNotice("course-update", "track:t", ["lesson:t/m/1"], now)).toMatchObject({ words: { name: "מסלול" }, href: "/tracks/t/m/1", excerpt: "שיעור" });
  });
  it("says nothing of what is hidden now", () => {
    expect(newsNotice("new-article", null, ["article:x"], now)).toBeNull();
    expect(newsNotice("course-update", "track:x", ["lesson:t/m/1"], now)).toBeNull();
  });
});
