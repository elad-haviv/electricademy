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

/** The document as it matters to the reader: the editor itself adds empty lines at the end. */
export function sameText(a: JSONContent, b: JSONContent): boolean {
  const text = (doc: JSONContent) => {
    const content = [...(doc.content ?? [])];
    while (content.at(-1)?.type === "paragraph" && !content.at(-1)!.content?.length) content.pop();
    return JSON.stringify(content);
  };
  return text(a) === text(b);
}

/**
 * What waits in this browser for a page that opens now. Changes made on the version that is still saved go on from where
 * they stopped (`current`). Those of another version are put aside under a name of their own (`older`), so that new typing
 * does not take their place, and wait there until the owner chooses.
 */
export function openBackups(id: string, revision: number, base: string): { current: Backup | null; older: OldBackup | null } {
  const all = readAll();
  let current = all[id] ?? null;
  if (current && (current.revision !== revision || current.base !== base)) {
    all[`${id}~${current.at}`] = current;
    delete all[id];
    writeAll(all);
    current = null;
  }
  const older = Object.entries(all)
    .filter(([key]) => key.startsWith(`${id}~`))
    .map(([key, backup]) => ({ ...backup, key }))
    .sort((a, b) => b.at - a.at);
  return { current, older: older[0] ?? null };
}
export type OldBackup = Backup & { key: string };
export const writeBackup = (id: string, backup: Omit<Backup, "at">) => writeAll({ ...readAll(), [id]: { ...backup, at: Date.now() } });
export function clearBackup(id: string) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}
