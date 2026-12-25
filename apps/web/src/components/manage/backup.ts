import type { JSONContent } from "@tiptap/core";

/** What the owner typed in the visual editor and did not save yet, kept in this browser (lib/consent/registry.ts). */
export interface Backup {
  doc: JSONContent;
  /** The repository's text and the revision it was opened on. */
  base: string;
  revision: number;
  at: number;
}

const KEY = "manage-draft";
const MAX_PAGES = 10;

function readAll(): Record<string, Backup> {
  try {
    const all: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return all && typeof all === "object" ? (all as Record<string, Backup>) : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, Backup>) {
  try {
    const latest = Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_PAGES);
    if (latest.length) window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(latest)));
    else window.localStorage.removeItem(KEY);
  } catch {
    // storage is full or blocked: the text is still in the editor
  }
}

export const readBackup = (id: string): Backup | null => readAll()[id] ?? null;
export const writeBackup = (id: string, backup: Omit<Backup, "at">) => writeAll({ ...readAll(), [id]: { ...backup, at: Date.now() } });
export function clearBackup(id: string) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}
