import { z } from "zod";
import { ARTICLE_CATEGORIES } from "@electricademy/content";
import { DEFAULT_LEVELS } from "./levels";

/**
 * The categories that tracks and articles are divided into. The defaults are here; once an admin saves a division
 * at /admin/categories, the saved one (table `category_layout`) replaces them. See docs/ARCHITECTURE.md, "Categories".
 */
export type CategoryKind = "tracks" | "articles";
/** The levels of difficulty of the tracks (lib/levels.ts) are a division like the others, stored beside them. */
export type LayoutKind = CategoryKind | "levels";

export interface Category {
  id: string;
  name: string;
  /** Slugs, in display order. */
  items: string[];
}

export interface CategoryLayout {
  categories: Category[];
  /** Slugs that were left without a category on purpose. */
  none: string[];
  /** Tracks shown on the home page, in display order. Not used for articles. */
  home: string[];
}

export interface CategoryGroup<T> {
  id: string;
  name: string;
  items: T[];
}

/** Id of the group that collects items with no category. */
export const OTHER_ID = "other";

const slug = z.string().min(1).max(100);
const slugs = z.array(slug).max(1000);
export const layoutSchema = z
  .object({
    categories: z
      .array(
        z.object({
          id: slug.regex(/^[a-z0-9-]+$/).refine((id) => id !== OTHER_ID),
          name: z.string().trim().min(1, "לכל קטגוריה צריך שם").max(60, "שם הקטגוריה ארוך מדי"),
          items: slugs,
        }),
      )
      .max(50, "יותר מדי קטגוריות"),
    none: slugs,
    home: slugs,
  })
  .refine((l) => new Set(l.categories.map((c) => c.id)).size === l.categories.length, "אותה קטגוריה מופיעה פעמיים")
  .refine((l) => new Set(l.categories.map((c) => c.name)).size === l.categories.length, "יש שתי קטגוריות באותו שם");

/** A new track must be added here (a test checks it). It then also reaches a division that was saved before it existed. */
const DEFAULT_TRACKS: CategoryLayout = {
  categories: [
    { id: "studies", name: "יסודות ולימודים", items: ["basics", "bagrut", "technician", "final-project", "academic"] },
    { id: "licensing-safety", name: "רישוי ובטיחות", items: ["licensing", "electrical-inspector", "shock-protection", "fire-detection"] },
    { id: "installations", name: "מתקני חשמל", items: ["professionals", "low-voltage-design", "high-voltage", "high-voltage-design", "data-center-design"] },
    {
      id: "energy-power",
      name: "אנרגיה, גיבוי והספק",
      items: ["solar-storage-design", "microgrid", "ups-systems", "dc-power-systems", "power-electronics-basics", "power-electronics-advanced", "power-supply-design"],
    },
    { id: "control", name: "בקרה ואוטומציה", items: ["scada-intro", "scada-bms-advanced", "control-theory", "control-theory-advanced"] },
    { id: "airfields", name: "שדות תעופה", items: ["airfield-lighting-maintenance", "airport-electrical-design"] },
    { id: "hvac-water", name: "מיזוג, מים וביוב", items: ["hvac-design", "hvac-maintenance", "water-sewage-design", "water-sewage-maintenance", "wastewater-treatment-design"] },
    { id: "management", name: "ניהול ואחזקה", items: ["building-maintenance", "mep-supervision", "project-management-basics", "project-management-advanced"] },
  ],
  none: [],
  home: ["basics", "bagrut", "licensing"],
};

export const DEFAULT_LAYOUTS: Record<LayoutKind, CategoryLayout> = {
  levels: DEFAULT_LEVELS,
  tracks: DEFAULT_TRACKS,
  articles: { categories: Object.entries(ARTICLE_CATEGORIES).map(([id, name]) => ({ id, name, items: [] })), none: [], home: [] },
};

/** An item to place. `category` is the default category id it declares itself (an article's frontmatter). */
export interface Placeable {
  slug: string;
  category?: string;
}

const defaultCategory = (kind: LayoutKind, item: Placeable) =>
  item.category ?? DEFAULT_LAYOUTS[kind].categories.find((c) => c.items.includes(item.slug))?.id;

/**
 * Every category with its items, empty ones included, and last the items with no category (only if there are any).
 * An item that the layout doesn't know, one added to the site after the last save, goes to its default category
 * if that still exists. A slug in the layout that no longer exists is ignored.
 */
export function groupByCategory<T extends Placeable>(kind: LayoutKind, layout: CategoryLayout, items: readonly T[]): CategoryGroup<T>[] {
  const left = new Map(items.map((i) => [i.slug, i]));
  const take = (slugs: string[]) =>
    slugs.flatMap((s) => {
      const item = left.get(s);
      left.delete(s);
      return item ? [item] : [];
    });
  const groups = layout.categories.map((c) => ({ id: c.id, name: c.name, items: take(c.items) }));
  const other = take(layout.none);
  for (const item of left.values()) {
    const id = defaultCategory(kind, item);
    (groups.find((g) => g.id === id)?.items ?? other).push(item);
  }
  return other.length ? [...groups, { id: OTHER_ID, name: "נושאים נוספים", items: other }] : groups;
}

/** The chosen tracks for the home page that are in `items`, in the chosen order. */
export function homeItems<T extends Placeable>(layout: CategoryLayout, items: readonly T[]): T[] {
  return layout.home.flatMap((s) => items.find((i) => i.slug === s) ?? []);
}
