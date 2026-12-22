/* Electricademy's host settings for the building-maintenance course (hand-written; scripts/sync-maintenance-course.mjs keeps it).
   Consent rules (docs/ARCHITECTURE.md, "Cookies and consent"): progress and settings are stored, and Unsplash photos are
   loaded, only while the visitor's record allows the "functional" category. src/lib/courses/course.test.ts keeps
   POLICY in step with POLICY_VERSION. */
(function () {
  "use strict";
  var POLICY = "2026-12-22";
  function functional() {
    try {
      var r = JSON.parse(localStorage.getItem("electricademy.consent") || "null");
      return !!r && r.schema === 1 && r.policyVersion === POLICY && Date.now() < Date.parse(r.expiresAt) && !!r.choices && r.choices.functional === true;
    } catch (e) { return false; }
  }
  window.COURSE_HOST = {
    name: "Electricademy",
    homeHref: "/courses/building-maintenance",
    homeLabel: "חזרה ל־Electricademy",
    canStore: functional,
    canLoadPhotos: functional,
    storageHref: "/courses/building-maintenance#progress",
    storageLabel: "להפעלת שמירה",
    privacyHtml: '<p>הקורס לא דורש הרשמה. ההתקדמות נשמרת רק בדפדפן שלכם, ורק אם אישרתם עוגיות פונקציונליות. תמונות הפתיחה של הפרקים נטענות מ־Unsplash באותו תנאי. פירוט ב<a href="/privacy">מדיניות הפרטיות</a> וב<a href="/cookies">מדיניות העוגיות</a>.</p>'
  };
})();
