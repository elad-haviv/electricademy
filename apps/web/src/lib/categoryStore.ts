import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { categoryLayouts, getDb } from "@electricademy/db";
import type { InlineField } from "@/components/manage/inlineStore";
import { categoryKey } from "./edits/keys";
import { DEFAULT_LAYOUTS, layoutSchema, type CategoryKind, type CategoryLayout, type LayoutKind } from "./categories";

/** The saved division, or the default one (revision 0) when nothing was saved. Throws when the database is down. */
export async function readLayout(kind: LayoutKind): Promise<{ layout: CategoryLayout; revision: number }> {
  const [row] = await getDb().select().from(categoryLayouts).where(eq(categoryLayouts.kind, kind)).limit(1);
  if (!row) return { layout: DEFAULT_LAYOUTS[kind], revision: 0 };
  return { layout: layoutSchema.parse(row.data), revision: row.revision };
}

/** For the pages that show the lists: they must not go down with the database. */
export const getLayout = cache(async (kind: LayoutKind): Promise<CategoryLayout> => {
  try {
    return (await readLayout(kind)).layout;
  } catch (error) {
    console.error("[categories] could not read the saved categories", error);
    return DEFAULT_LAYOUTS[kind];
  }
});

/** The names of the categories as texts a manager can type over in place, by category id. */
export async function categoryFields(kind: CategoryKind): Promise<Record<string, InlineField>> {
  const { layout, revision } = await readLayout(kind).catch(() => ({ layout: null, revision: 0 }));
  return Object.fromEntries(
    (layout?.categories ?? []).map((c) => [c.id, { id: categoryKey(kind, c.id), label: `שם הקטגוריה: ${c.name}`, start: c.name, live: c.name, hasDraft: false, state: "none", base: null, revision }]),
  );
}

/** Stores the division unless someone saved after `revision` was read. Returns the new revision, or null when refused. */
export async function writeLayout(kind: LayoutKind, layout: CategoryLayout, revision: number): Promise<number | null> {
  const data = { ...layout };
  const next = revision + 1;
  const saved =
    revision === 0
      ? await getDb().insert(categoryLayouts).values({ kind, data, revision: next }).onConflictDoNothing().returning({ revision: categoryLayouts.revision })
      : await getDb()
          .update(categoryLayouts)
          .set({ data, revision: next, updatedAt: new Date() })
          .where(and(eq(categoryLayouts.kind, kind), eq(categoryLayouts.revision, revision)))
          .returning({ revision: categoryLayouts.revision });
  return saved[0]?.revision ?? null;
}
