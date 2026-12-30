import { currentChoices } from "@/lib/consent/store";

/** Where the learner stopped in each video, and at what speed they watch. Kept in this browser only with consent. */
const KEY = "electricademy.video.v1";
/** [seconds, watched to the end] by "<track>/<module>/<lesson>". */
interface Saved {
  rate?: number;
  at: Record<string, [number, boolean]>;
}
let memory: Saved = { at: {} };
let loaded = false;

export function readSaved(): Saved {
  if (!loaded && currentChoices().functional) {
    loaded = true;
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
      if (raw && typeof raw.at === "object" && raw.at) memory = { rate: typeof raw.rate === "number" ? raw.rate : undefined, at: { ...raw.at, ...memory.at } };
    } catch {
      // a broken or blocked storage is an empty one
    }
  }
  return memory;
}

export function save(change: { rate?: number; lesson?: string; seconds?: number; done?: boolean }): void {
  const now = readSaved();
  if (change.rate) now.rate = change.rate;
  if (change.lesson) now.at[change.lesson] = [Math.floor(change.seconds ?? 0), change.done || now.at[change.lesson]?.[1] || false];
  if (!currentChoices().functional) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    // full or blocked: it stays in memory
  }
}
