import type { JSONContent } from "@tiptap/core";

/** What a member typed and did not publish yet, kept in this browser (lib/consent/registry.ts). */
export interface Draft {
  doc: JSONContent;
  title?: string;
  tag?: string;
  at: number;
}
const KEY = "community-draft";
const MAX = 20;
const MONTH = 30 * 86_400_000;

function all(): Record<string, Draft> {
  try {
    const found: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return found && typeof found === "object" ? (found as Record<string, Draft>) : {};
  } catch {
    return {};
  }
}

function write(drafts: Record<string, Draft>) {
  try {
    const keep = Object.entries(drafts).filter(([, d]) => d.at > Date.now() - MONTH).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX);
    if (keep.length) window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
    else window.localStorage.removeItem(KEY);
  } catch {
    // storage is full or blocked: the text is still in the editor
  }
}

export const readDraft = (key: string): Draft | null => all()[key] ?? null;
export const saveDraft = (key: string, draft: Omit<Draft, "at">) => write({ ...all(), [key]: { ...draft, at: Date.now() } });
export function dropDraft(key: string) {
  const drafts = all();
  delete drafts[key];
  write(drafts);
}
