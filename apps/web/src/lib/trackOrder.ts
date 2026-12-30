const day = new Intl.DateTimeFormat("he-IL", { dateStyle: "long", timeZone: "Asia/Jerusalem" });
const dayId = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" });

/** The items by when they were created, in a group for each day. Items created together keep their order. */
export function byDay<T extends { created: string }>(items: readonly T[], order: "new" | "old"): { id: string; name: string; items: T[] }[] {
  const sign = order === "new" ? -1 : 1;
  const groups = new Map<string, { id: string; name: string; items: T[] }>();
  for (const item of [...items].sort((a, b) => sign * (Date.parse(a.created) - Date.parse(b.created)))) {
    const at = new Date(item.created);
    const id = dayId.format(at);
    const group = groups.get(id) ?? { id, name: day.format(at), items: [] };
    group.items.push(item);
    groups.set(id, group);
  }
  return [...groups.values()];
}
