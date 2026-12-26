import type { Result } from "@/lib/edits/actions";
import type { EditState } from "@/lib/edits/resolve";

/** A short text as it stands on the page, for the bar that saves it. */
export interface InlineField {
  /** The key of the edit (lib/edits/keys.ts). */
  id: string;
  label: string;
  /** Shown in edit mode: the draft, if there is one. */
  start: string;
  /** What visitors get now. */
  live: string;
  hasDraft: boolean;
  state: EditState;
  /** The repository's version, when it changed too. */
  base: string | null;
  revision: number;
}

/** What was typed over a text and is not saved yet. */
export interface PendingText {
  key: string;
  label: string;
  /** The page it was typed on. */
  path: string;
  from: string;
  /** The draft that publishing takes the place of, for undo. */
  draft: string | null;
  text: string;
  revision: number;
  /** Saved elsewhere since, as the owner should see it before saving over it. */
  theirs?: string;
}

/** What was just done from the page itself, for the bar to say and to undo. */
export interface Notice {
  path: string;
  text: string;
  error?: boolean;
  undo?: () => Promise<Result<{ revision: number }>>;
}

interface State {
  pending: ReadonlyMap<string, PendingText>;
  /** The text the cursor is in. */
  focused: InlineField | null;
  notice: Notice | null;
}

/**
 * The unsaved short texts. They live outside React, so they stay while the owner goes from page to page, and every
 * place that shows the same text shows what was typed. Closing the tab loses them; the bar warns first.
 */
let state: State = { pending: new Map(), focused: null, notice: null };
/** What was saved from here. Until the page catches up with the revision, a text keeps showing what was typed. */
const saved = new Map<string, { revision: number; text?: string }>();
const listeners = new Set<() => void>();

const EMPTY: State = { pending: new Map(), focused: null, notice: null };
function update(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const inlineStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => state,
  getOnServer: () => EMPTY,
};

export const savedRevision = (key: string) => saved.get(key)?.revision ?? 0;
export const notify = (notice: Omit<Notice, "path"> | null) => update({ notice: notice && { ...notice, path: window.location.pathname } });
/** Before something new is said. What can still be undone stays until it is closed. */
export const clearNotice = () => {
  if (state.notice && !state.notice.undo) notify(null);
};
export const focusText = (focused: InlineField | null) => update({ focused });

export function typeText(field: InlineField, text: string) {
  // the page may still show the version before the last save
  const last = saved.get(field.id);
  const ahead = last && last.revision > field.revision ? last : undefined;
  const from = ahead?.text ?? field.start;
  const pending = new Map(state.pending);
  const before = pending.get(field.id);
  if (text === (before?.from ?? from)) pending.delete(field.id);
  else {
    pending.set(field.id, {
      ...(before ?? {
        key: field.id,
        label: field.label,
        path: window.location.pathname,
        from,
        draft: field.hasDraft && !ahead ? field.start : null,
        revision: ahead?.revision ?? field.revision,
      }),
      text,
    });
  }
  update({ pending });
}

export function dropTexts(keys: Iterable<string>) {
  const pending = new Map(state.pending);
  for (const k of keys) pending.delete(k);
  update({ pending });
}

export const restoreTexts = (texts: ReadonlyMap<string, PendingText>) => update({ pending: new Map([...state.pending, ...texts]) });

/**
 * A text was saved, undone or put back: `revision` is what the page has to catch up with. `text` is what was sent; what
 * was typed after that stays unsaved.
 */
export function textSaved(key: string, revision: number, text?: string) {
  saved.set(key, { revision, text });
  const now = state.pending.get(key);
  if (now && text !== undefined && now.text !== text) {
    update({ pending: new Map(state.pending).set(key, { ...now, from: text, draft: null, revision, theirs: undefined }) });
  } else dropTexts([key]);
}

/** Someone saved the same text in the meantime. The next save goes over that, now that the owner has seen it. */
export function textChangedElsewhere(key: string, now: { live: string; draft: string | null; revision: number }) {
  const text = state.pending.get(key);
  if (!text) return;
  const theirs = now.draft === null ? `באתר עכשיו: ${now.live}` : `טיוטה חדשה יותר: ${now.draft}`;
  update({ pending: new Map(state.pending).set(key, { ...text, theirs, from: now.draft ?? now.live, draft: now.draft, revision: now.revision }) });
}
