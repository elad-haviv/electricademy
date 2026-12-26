import { describe, expect, it } from "vitest";
import { layoutSchema, type CategoryLayout } from "./categories";
import { applyLevelChange, levelChangeSchema, type LevelChange } from "./levels";

const start: CategoryLayout = {
  categories: [
    { id: "a", name: "קל", items: ["x", "y"] },
    { id: "b", name: "קשה", items: ["z"] },
  ],
  none: ["w"],
  home: [],
};
const apply = (change: LevelChange) => {
  const next = applyLevelChange(start, change, "new");
  if (typeof next === "string") return next;
  expect(layoutSchema.safeParse(next).success).toBe(true);
  return { ...Object.fromEntries(next.categories.map((c) => [`${c.id}:${c.name}`, c.items])), none: next.none };
};

describe("applyLevelChange", () => {
  it("gives a track a level, or none", () => {
    expect(apply({ type: "set", slug: "x", level: "b" })).toEqual({ "a:קל": ["y"], "b:קשה": ["z", "x"], none: ["w"] });
    expect(apply({ type: "set", slug: "w", level: "a" })).toEqual({ "a:קל": ["x", "y", "w"], "b:קשה": ["z"], none: [] });
    expect(apply({ type: "set", slug: "x", level: null })).toEqual({ "a:קל": ["y"], "b:קשה": ["z"], none: ["w", "x"] });
  });

  it("adds a level at the end, and gives it to the track it was added from", () => {
    expect(apply({ type: "add", name: "חדש" })).toEqual({ "a:קל": ["x", "y"], "b:קשה": ["z"], "new:חדש": [], none: ["w"] });
    expect(apply({ type: "add", name: "חדש", slug: "x" })).toEqual({ "a:קל": ["y"], "b:קשה": ["z"], "new:חדש": ["x"], none: ["w"] });
  });

  it("renames, and refuses a name that is taken", () => {
    expect(apply({ type: "rename", id: "a", name: "קל מאוד" })).toHaveProperty("a:קל מאוד", ["x", "y"]);
    expect(apply({ type: "rename", id: "a", name: "קשה" })).toBe("כבר יש רמה בשם הזה");
    expect(apply({ type: "add", name: "קל" })).toBe("כבר יש רמה בשם הזה");
  });

  it("moves a level, and stays in place at the ends", () => {
    const order = (change: LevelChange) => (applyLevelChange(start, change, "new") as CategoryLayout).categories.map((c) => c.id);
    expect(order({ type: "move", id: "b", step: -1 })).toEqual(["b", "a"]);
    expect(order({ type: "move", id: "a", step: 1 })).toEqual(["b", "a"]);
    expect(order({ type: "move", id: "a", step: -1 })).toEqual(["a", "b"]);
    expect(order({ type: "move", id: "b", step: 1 })).toEqual(["a", "b"]);
  });

  it("keeps the tracks of a deleted level, without a level", () => {
    expect(apply({ type: "remove", id: "a" })).toEqual({ "b:קשה": ["z"], none: ["w", "x", "y"] });
  });

  it("refuses a level that is gone", () => {
    for (const change of [{ type: "set", slug: "x", level: "q" }, { type: "remove", id: "q" }, { type: "rename", id: "q", name: "ש" }, { type: "move", id: "q", step: 1 }] as const) expect(apply(change)).toContain("כבר לא ברשימה");
  });
});

it("a level needs a name", () => {
  expect(levelChangeSchema.safeParse({ type: "add", name: "  " }).success).toBe(false);
});
