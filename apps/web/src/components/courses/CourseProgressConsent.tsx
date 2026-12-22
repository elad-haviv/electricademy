"use client";

import { buttonClass, Card } from "@electricademy/ui";
import { grantConsent, useConsent } from "@/lib/consent/store";

/** Says whether the course may keep progress in this browser, and lets the learner turn it on. */
export function CourseProgressConsent() {
  const { loaded, choices } = useConsent();
  const on = loaded && choices.functional;
  return (
    <Card id="progress" className="scroll-mt-24">
      <h2 className="text-lg font-bold">שמירת ההתקדמות</h2>
      <p role="status" className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {on
          ? "ההתקדמות נשמרת בדפדפן הזה. כדי להמשיך במכשיר אחר, מעתיקים קוד העברה מעמוד ההתקדמות שבקורס."
          : "ההתקדמות בקורס נשמרת בדפדפן רק אם מאשרים עוגיות פונקציונליות. בלי אישור הקורס עובד, אבל נשכח כשסוגרים את הדף, ותמונות הפתיחה של הפרקים (מ־Unsplash) לא נטענות."}
      </p>
      {loaded && !on && (
        <button type="button" onClick={() => grantConsent(["functional"])} className={buttonClass("secondary", "mt-3")}>
          אישור ושמירת ההתקדמות
        </button>
      )}
    </Card>
  );
}
