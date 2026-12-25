"use client";

import { buttonClass, Card } from "@electricademy/ui";
import { grantConsent, useConsent } from "@/lib/consent/store";

/**
 * Progress is saved in the account whatever the visitor chose. Functional consent adds two things inside
 * the course: a copy in this browser for a weak connection and, where a course loads them, chapter photos
 * from Unsplash (photos).
 */
export function CourseProgressConsent({ photos }: { photos: boolean }) {
  const { loaded, choices } = useConsent();
  const on = loaded && choices.functional;
  return (
    <Card id="progress" className="scroll-mt-24">
      <h2 className="text-lg font-bold">שמירת ההתקדמות</h2>
      <p role="status" className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {on
          ? "ההתקדמות נשמרת בחשבון שלך, ואפשר להמשיך מכל מכשיר שמתחברים ממנו. עותק נשמר גם בדפדפן הזה, למקרה של חיבור חלש."
          : `ההתקדמות נשמרת בחשבון שלך, ואפשר להמשיך מכל מכשיר שמתחברים ממנו. אישור עוגיות פונקציונליות מוסיף עותק בדפדפן הזה, למקרה של חיבור חלש${photos ? ", ומאפשר לטעון את תמונות הפתיחה של הפרקים (מ־Unsplash)" : ""}.`}
      </p>
      {loaded && !on && (
        <button type="button" onClick={() => grantConsent(["functional"])} className={buttonClass("secondary", "mt-3")}>
          אישור עוגיות פונקציונליות
        </button>
      )}
    </Card>
  );
}
