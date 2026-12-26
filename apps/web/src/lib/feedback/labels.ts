/** Hebrew wording of the reports of mistakes in the content. Browser-safe. */

export const FEEDBACK_KINDS = {
  danger: "מסוכן לפעול לפי זה",
  wrong: "טעות בתוכן או בחישוב",
  law: "לא תואם לתקנות",
  unclear: "לא ברור",
  typo: "שגיאת כתיב",
  broken: "משהו לא עובד",
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

export const REJECT_REASONS = {
  correct: "התוכן נכון",
  known: "כבר דווח קודם",
  "not-found": "לא מצאנו את הבעיה",
  details: "חסרים פרטים",
  topic: "לא קשור לתוכן של העמוד",
  other: "סיבה אחרת",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export const NOTE_MAX = 2000;
export const EXCERPT_MAX = 400;
export const PLACE_MAX = 120;
/** Stands around a formula in an excerpt. It is not seen (a word joiner). */
export const FORMULA = "\u2060";

export const FEEDBACK_STATUS = { open: "בבדיקה", accepted: "התקבל", rejected: "לא התקבל" } as const;
export type FeedbackStatus = keyof typeof FEEDBACK_STATUS;

/**
 * An address that opens the page at the words themselves: browsers scroll to a text fragment and mark it. Only the start
 * of the first line is used, as a fragment that crosses paragraphs is not found; the words must end at a whole word.
 */
export function hrefToWords(href: string, excerpt: string | null): string {
  const line = excerpt?.split("\n").find((l) => l.trim().length > 2)?.trim() ?? "";
  // the browser does not find a formula by its letters
  const words = (line.split(FORMULA)[0]!.trim().match(/\S+/g) ?? []).slice(0, 8);
  // the last word may have been marked in part
  if (words.length > 1 && line.split(/\s+/).length === words.length) words.pop();
  if (!words.length || href.includes("#/")) return href;
  return `${href}${href.includes("#") ? "" : "#"}:~:text=${encodeURIComponent(words.join(" ")).replace(/-/g, "%2D")}`;
}

/** Dangerous content first; reports of the same page stand together, at the place of the oldest of them. */
export function inOrder<T extends { id: number; about: string; kind: FeedbackKind | null }>(rows: readonly T[]): T[] {
  const pages = new Map<string, { danger: boolean; first: number; rows: T[] }>();
  for (const r of [...rows].sort((a, b) => a.id - b.id)) {
    const page = pages.get(r.about) ?? { danger: false, first: r.id, rows: [] };
    page.danger ||= r.kind === "danger";
    page.rows.push(r);
    pages.set(r.about, page);
  }
  return [...pages.values()].sort((a, b) => Number(b.danger) - Number(a.danger) || a.first - b.first).flatMap((p) => p.rows);
}
