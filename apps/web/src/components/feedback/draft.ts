import type { FeedbackKind } from "@/lib/feedback/labels";
import type { Marked } from "./ReportForm";

/** A report that was not sent yet, kept until the tab is closed (lib/consent/registry.ts). */
interface Draft {
  about: string;
  note: string;
  kind: FeedbackKind | null;
  marked: Marked;
  /** The writer went to sign in: the form opens again when they are back. */
  resume?: boolean;
}
const KEY = "feedback-draft";

export function readDraft(about: string): Draft | null {
  try {
    const d = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Draft | null;
    return d?.about === about && typeof d.note === "string" ? d : null;
  } catch {
    return null;
  }
}
export function saveDraft(draft: Draft) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // storage is full or blocked: the text is still in the form
  }
}
export function dropDraft(about: string) {
  if (!readDraft(about)) return;
  window.sessionStorage.removeItem(KEY);
}
