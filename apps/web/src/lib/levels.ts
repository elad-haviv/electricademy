import { z } from "zod";
import type { CategoryLayout } from "./categories";

/**
 * The levels of difficulty of the tracks, from the easiest to the hardest. The defaults are here; once an admin
 * changes anything in the list beside a track's level, the saved list (kind "levels" in the table
 * `category_layout`) replaces them. See docs/ARCHITECTURE.md, "Levels". Browser-safe.
 */
export const DEFAULT_LEVELS: CategoryLayout = {
  categories: [
    { id: "zero", name: "מתחילים מאפס", items: ["basics"] },
    { id: "basic", name: "רמה בסיסית", items: ["bagrut", "scada-intro", "project-management-basics", "building-maintenance"] },
    {
      id: "intermediate",
      name: "רמה בינונית",
      items: [
        "technician", "final-project", "licensing", "professionals", "shock-protection", "fire-detection", "low-voltage-design", "high-voltage",
        "airfield-lighting-maintenance", "hvac-maintenance", "water-sewage-maintenance", "ups-systems", "dc-power-systems", "power-electronics-basics", "mep-supervision",
      ],
    },
    {
      id: "advanced",
      name: "רמה מתקדמת",
      items: [
        "academic", "electrical-inspector", "high-voltage-design", "data-center-design", "solar-storage-design", "microgrid", "power-electronics-advanced",
        "power-supply-design", "scada-bms-advanced", "control-theory", "control-theory-advanced", "airport-electrical-design", "hvac-design",
        "water-sewage-design", "wastewater-treatment-design", "project-management-advanced",
      ],
    },
  ],
  none: [],
  home: [],
};

export interface Level {
  id: string;
  name: string;
  /** How many tracks have it, the hidden ones included. */
  count: number;
}

const id = z.string().min(1).max(100);
const name = z.string().trim().min(1, "צריך לכתוב שם").max(60, "השם ארוך מדי");
/** One change to an ordered list that tracks are divided by: the levels, or the categories. */
export const listChangeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("set"), slug: id, to: id.nullable() }),
  /** With `slug`, the new one is also given to that track. */
  z.object({ type: z.literal("add"), name, slug: id.optional() }),
  z.object({ type: z.literal("rename"), id, name }),
  z.object({ type: z.literal("move"), id, step: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ type: z.literal("remove"), id }),
]);
export type ListChange = z.infer<typeof listChangeSchema>;

/** The list after a change, or what to tell the owner when it cannot be made. */
export function applyListChange(layout: CategoryLayout, change: ListChange, newId: string, noun: "רמה" | "קטגוריה"): CategoryLayout | string {
  const GONE = `ה${noun} כבר לא ברשימה. צריך לרענן את העמוד.`;
  const levels = layout.categories;
  const give = (list: CategoryLayout["categories"], slug: string, to: string | null): CategoryLayout => {
    const without = (slugs: string[]) => slugs.filter((s) => s !== slug);
    return {
      ...layout,
      categories: list.map((l) => ({ ...l, items: l.id === to ? [...without(l.items), slug] : without(l.items) })),
      none: to === null ? [...without(layout.none), slug] : without(layout.none),
    };
  };
  if (change.type === "set") return change.to === null || levels.some((l) => l.id === change.to) ? give(levels, change.slug, change.to) : GONE;

  const taken = "name" in change && levels.some((l) => l.name === change.name && !(change.type === "rename" && l.id === change.id));
  if (taken) return `כבר יש ${noun} בשם הזה`;
  if (change.type === "add") {
    const list = [...levels, { id: newId, name: change.name, items: [] }];
    return change.slug === undefined ? { ...layout, categories: list } : give(list, change.slug, newId);
  }

  const at = levels.findIndex((l) => l.id === change.id);
  const level = levels[at];
  if (!level) return GONE;
  if (change.type === "rename") return { ...layout, categories: levels.map((l) => (l === level ? { ...l, name: change.name } : l)) };
  const others = levels.filter((l) => l !== level);
  if (change.type === "remove") return { ...layout, categories: others, none: [...layout.none, ...level.items] };
  others.splice(Math.max(0, at + change.step), 0, level);
  return { ...layout, categories: others };
}
