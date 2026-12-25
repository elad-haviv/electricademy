import type { ContentEdit } from "./types";
import { sameValue } from "./keys";

/**
 * How a change made from the site meets the repository's version of the same field. Pure.
 *
 * - "none": nothing is published from the site.
 * - "merged": the repository already says the same.
 * - "active": the owner's version shows.
 * - "conflict": the repository changed since the owner saved. The owner's version keeps showing and the owner is
 *   asked to choose. A flag of publicity is the exception: whichever of the two hides, wins.
 */
export type EditState = "none" | "merged" | "active" | "conflict";

export function resolveField<T>(edit: Pick<ContentEdit, "value" | "base"> | undefined, base: T): { value: T; state: EditState } {
  if (!edit || edit.value === null || edit.value === undefined) return { value: base, state: "none" };
  if (sameValue(edit.value, base)) return { value: base, state: "merged" };
  const value = edit.value as T;
  if (sameValue(edit.base, base)) return { value, state: "active" };
  if (typeof base === "boolean") return { value: (base && value) as T, state: "conflict" };
  return { value, state: "conflict" };
}

/**
 * The items in the order the owner chose. An item the owner has not seen, added since, comes right after the item
 * it follows in the repository; a slug that no longer exists is ignored.
 */
export function applyOrder<T extends { slug: string }>(items: readonly T[], order: readonly string[] | undefined): T[] {
  if (!order) return [...items];
  const bySlug = new Map(items.map((i) => [i.slug, i]));
  const out = [...new Set(order)].flatMap((s) => bySlug.get(s) ?? []);
  items.forEach((item, i) => {
    if (out.includes(item)) return;
    const before = i > 0 ? out.indexOf(items[i - 1]!) : -1;
    out.splice(before + 1, 0, item);
  });
  return out;
}
