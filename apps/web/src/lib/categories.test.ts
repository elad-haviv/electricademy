import { describe, expect, it } from "vitest";
import { ARTICLE_CATEGORIES, listArticles, TRACKS } from "@electricademy/content";
import { DEFAULT_LAYOUTS, groupByCategory, homeItems, layoutSchema, OTHER_ID, type CategoryLayout } from "./categories";

const shape = (groups: { id: string; items: { slug: string }[] }[]) => Object.fromEntries(groups.map((g) => [g.id, g.items.map((i) => i.slug)]));
const layout = (categories: Record<string, string[]>, none: string[] = []): CategoryLayout => ({
  categories: Object.entries(categories).map(([id, items]) => ({ id, name: id, items })),
  none,
  home: [],
});

describe("the default categories", () => {
  it("are valid", () => {
    for (const l of Object.values(DEFAULT_LAYOUTS)) expect(layoutSchema.safeParse(l).success).toBe(true);
  });

  it("hold every track exactly once (a new track must be added to lib/categories.ts)", () => {
    expect(DEFAULT_LAYOUTS.tracks.categories.flatMap((c) => c.items).sort()).toEqual(TRACKS.map((t) => t.slug).sort());
  });

  it("give every track one level (a new track must be added to lib/levels.ts)", () => {
    expect(DEFAULT_LAYOUTS.levels.categories.flatMap((c) => c.items).sort()).toEqual(TRACKS.map((t) => t.slug).sort());
  });

  it("hold every article", () => {
    for (const a of listArticles()) expect(Object.keys(ARTICLE_CATEGORIES)).toContain(a.category);
  });

  it("put only public tracks on the home page", () => {
    const { home } = DEFAULT_LAYOUTS.tracks;
    expect(homeItems(DEFAULT_LAYOUTS.tracks, TRACKS.filter((t) => t.public)).map((t) => t.slug)).toEqual(home);
  });
});

describe("groupByCategory", () => {
  it("keeps the saved order and ignores what no longer exists", () => {
    const groups = groupByCategory("tracks", layout({ b: ["licensing", "gone", "basics"], a: [] }), [{ slug: "basics" }, { slug: "licensing" }]);
    expect(shape(groups)).toEqual({ b: ["licensing", "basics"], a: [] });
  });

  it("puts an item added after the save in its default category, if it is still there", () => {
    expect(shape(groupByCategory("tracks", layout({ studies: [] }), [{ slug: "basics" }]))).toEqual({ studies: ["basics"] });
    expect(shape(groupByCategory("tracks", layout({ mine: [] }), [{ slug: "basics" }]))).toEqual({ mine: [], [OTHER_ID]: ["basics"] });
    expect(shape(groupByCategory("articles", layout({ news: [] }), [{ slug: "x", category: "news" }]))).toEqual({ news: ["x"] });
  });

  it("leaves an item without a category when that was the choice", () => {
    expect(shape(groupByCategory("tracks", layout({ studies: [] }, ["basics"]), [{ slug: "basics" }]))).toEqual({ studies: [], [OTHER_ID]: ["basics"] });
  });
});

describe("layoutSchema", () => {
  it("refuses an empty name, a repeated name and the reserved id", () => {
    const cat = (id: string, name: string) => ({ id, name, items: [] });
    const ok = (...categories: object[]) => layoutSchema.safeParse({ categories, none: [], home: [] }).success;
    expect(ok(cat("a", "א"), cat("b", "ב"))).toBe(true);
    expect(ok(cat("a", " "))).toBe(false);
    expect(ok(cat("a", "א"), cat("b", "א "))).toBe(false);
    expect(ok(cat(OTHER_ID, "א"))).toBe(false);
  });
});
