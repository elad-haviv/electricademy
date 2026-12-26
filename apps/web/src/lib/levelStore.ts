import "server-only";
import { cache } from "react";
import { groupByCategory, OTHER_ID } from "./categories";
import { getLayout } from "./categoryStore";
import { getTracks } from "./edits/catalog";
import type { Level } from "./levels";

/** The levels from the easiest to the hardest, and the level of each track that has one. */
export const getLevels = cache(async (): Promise<{ levels: Level[]; of: ReadonlyMap<string, string> }> => {
  const [layout, tracks] = await Promise.all([getLayout("levels"), getTracks()]);
  const groups = groupByCategory("levels", layout, tracks).filter((g) => g.id !== OTHER_ID);
  return {
    levels: groups.map((g) => ({ id: g.id, name: g.name, count: g.items.length })),
    of: new Map(groups.flatMap((g) => g.items.map((t) => [t.slug, g.id] as const))),
  };
});
