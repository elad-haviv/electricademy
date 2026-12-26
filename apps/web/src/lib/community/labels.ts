/** Hebrew wording of the community's fixed values. Browser-safe. */

/** Why a manager acted. The wording is public, so it names a category and never accuses anyone. */
export const REASONS = {
  danger: "מידע שעלול לסכן חיים",
  private: "פרטים אישיים",
  respect: "לשון לא מכבדת",
  spam: "ספאם או פרסום",
  topic: "לא קשור לנושא",
  copyright: "תוכן מוגן בזכויות יוצרים",
  technical: "סידור טכני (קישור, עיצוב, כתיב)",
  other: "סיבה אחרת",
} as const;
export type Reason = keyof typeof REASONS;
/** How a reason is told to everyone. */
export const because = (r: Reason | null) => (r === null ? "" : r === "other" ? "ההסבר נמסר לכותב" : `הסיבה: ${REASONS[r]}`);
export const isReason = (v: unknown): v is Reason => typeof v === "string" && Object.hasOwn(REASONS, v);

/** Reasons that only fit a change of wording: nothing is hidden and nobody is suspended for them. */
export const EDIT_ONLY: readonly Reason[] = ["technical"];

export const REPORT_REASONS = {
  danger: "עצה מסוכנת בחשמל",
  private: "פרטים אישיים",
  respect: "פגיעה או הטרדה",
  spam: "ספאם",
  other: "משהו אחר",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** What managers and authors did (community_log.kind). */
export const LOG_KINDS = {
  edit: "עריכת הודעה",
  hide: "הסתרה",
  unhide: "ביטול הסתרה",
  restore: "החזרת הנוסח המקורי",
  retitle: "שינוי כותרת",
  retag: "העברה לנושא אחר",
  lock: "נעילת דיון",
  unlock: "פתיחת דיון לתגובות",
  pin: "נעיצה",
  unpin: "ביטול נעיצה",
  warn: "אזהרת בטיחות",
  unwarn: "הסרת אזהרת בטיחות",
  accept: "סימון תשובה שעזרה",
  unaccept: "ביטול סימון התשובה",
  suspend: "השעיית כתיבה",
  unsuspend: "ביטול השעיה",
  "clear-profile": "מחיקת התמונה והטקסט מפרופיל",
  reports: "בדיקת דיווחים, בלי שינוי",
  appeal: "מענה לערעור",
  purge: "מחיקת המקור לצמיתות",
  "self-edit": "עריכה של הכותב",
  "self-delete": "מחיקה של הכותב",
} as const;
export type LogKind = keyof typeof LOG_KINDS;

/** What a notification is about (notification.kind). */
export const NOTICE_KINDS = ["mention", "reply", "thread", "new-thread", "accepted", "decision", "appeal", "report-handled", "report-kept", "feedback-accepted", "feedback-rejected", "feedback-undone", "new-course", "new-article", "course-update"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** A decision that its author can appeal. */
export const APPEALABLE: readonly LogKind[] = ["edit", "hide", "lock", "suspend"];
export const APPEAL_DAYS = 30;

export const SUSPENSIONS = { day: "יום", week: "שבוע", open: "עד להודעה חדשה" } as const;
export type Suspension = keyof typeof SUSPENSIONS;

export const FILTERS = { all: "הכול", waiting: "מחכים לתשובה", solved: "נפתרו", mine: "שלי" } as const;
export type Filter = keyof typeof FILTERS;

const IL = { timeZone: "Asia/Jerusalem" } as const;
const day = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", ...IL });
const full = new Intl.DateTimeFormat("he-IL", { dateStyle: "long", timeStyle: "short", ...IL });

export const fullDate = (d: Date) => full.format(d);
export const shortDate = (d: Date) => day.format(d);

/** "לפני 3 שעות" for a week, then the date. */
export function relativeDate(d: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (minutes < 1) return "עכשיו";
  if (minutes < 60) return minutes === 1 ? "לפני דקה" : `לפני ${minutes} דקות`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "לפני שעה" : hours === 2 ? "לפני שעתיים" : `לפני ${hours} שעות`;
  const days = Math.floor(hours / 24);
  if (days <= 7) return days === 1 ? "אתמול" : days === 2 ? "לפני יומיים" : `לפני ${days} ימים`;
  return day.format(d);
}

export const repliesText = (n: number) => (n === 0 ? "אין תגובות" : n === 1 ? "תגובה אחת" : `${n} תגובות`);
export const threadsText = (n: number) => (n === 1 ? "דיון אחד" : `${n} דיונים`);
export const helpedText = (n: number) => (n === 1 ? "תשובה אחת שעזרה" : `${n} תשובות שעזרו`);
/** "Until further notice" is kept as a date in the year 2999. */
export const isOpenEnded = (d: Date) => d.getUTCFullYear() > 2900;

/** The address of a message; the page finds which page of the discussion it is on. */
export const messageHref = (threadId: number, postId: number | null) => (postId ? `/community/${threadId}?m=${postId}#m-${postId}` : `/community/${threadId}`);
