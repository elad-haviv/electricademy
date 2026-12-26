/* Electricademy's host settings for the building-maintenance course (hand-written; scripts/sync-maintenance-course.mjs keeps it).

   Progress lives in the learner's account: every change is sent to /api/courses/building-maintenance/progress, where it is
   merged with what other devices saved (src/lib/courses/progress.ts), and the account copy is loaded before the first screen.
   The copy in this browser (localStorage) is only a buffer for a bad connection.

   Consent rules (docs/ARCHITECTURE.md, "Cookies and consent"): that browser copy and the settings are kept, and Unsplash
   photos are loaded, only while the visitor's record allows the "functional" category. Saving to the account does not
   depend on it. src/lib/courses/course.test.ts keeps POLICY in step with POLICY_VERSION. */
(function () {
  "use strict";
  var POLICY = "2026-12-22";
  var API = "/api/courses/building-maintenance/progress";
  var LANDING = "/courses/building-maintenance";

  function functional() {
    try {
      var r = JSON.parse(localStorage.getItem("electricademy.consent") || "null");
      return !!r && r.schema === 1 && r.policyVersion === POLICY && Date.now() < Date.parse(r.expiresAt) && !!r.choices && r.choices.functional === true;
    } catch (e) { return false; }
  }
  function course() { return window.COURSE; }

  /* ---------- talking to the account ---------- */
  var epoch = 0;        // resets so far, as the server counts them
  var owner;            // opaque tag of the signed-in account: a browser copy that carries another tag is someone else's
  var edits = 0;        // changes made in this page
  var sent = 0;         // ...and how many of them the account already has
  var timer = 0, busy = false, again = false, replaceNext = false, retry = 0, hiddenAt = 0;
  var waiting = 0;      // when the oldest unsent change was made
  var problem = null;   // null | "offline" | "signin" | "locked" | "rejected"

  function setProblem(p) {
    if (problem === p) return;
    problem = p;
    var c = course(); if (c && c.hostbar) c.hostbar();
  }
  function request(method, body, opts) {
    opts = opts || {};
    var ctl = window.AbortController ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, opts.timeout || 12000) : 0;
    return fetch(API, {
      method: method, credentials: "same-origin", cache: "no-store", keepalive: !!opts.keepalive, signal: ctl ? ctl.signal : undefined,
      headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      clearTimeout(t);
      if (r.status === 401) throw "signin";
      if (r.status === 403) throw "locked";
      if (r.status === 400 || r.status === 413) throw "rejected";
      if (!r.ok) throw "offline";
      return r.json();
    }, function () { clearTimeout(t); throw "offline"; });
  }
  /* Marks a state with the account it belongs to and its reset count, so the copy in this browser carries them too. */
  function tag(state) { state.epoch = epoch; if (owner) state.owner = owner; return state; }
  function took(res) { epoch = res.epoch; owner = res.owner || owner; retry = 0; setProblem(null); }
  /* Screens that should not be redrawn under the learner's hands: a quiz, a practice, a card session. */
  function calm() { return !/^#\/(ch\/\d+\/(quiz|p\/)|final|diagnostic|review|cards\/)/.test(location.hash); }

  /* Sends the current state. The answer says whether the account knows more than this page (another device was busy),
     or whether this page is out of date altogether (the progress was reset elsewhere, or belongs to another account). */
  function push(refresh, keepalive) {
    clearTimeout(timer); timer = 0;
    var c = course(); if (!c) return;
    if (busy) { again = true; return; }
    busy = true; waiting = 0;
    var mark = edits, replace = replaceNext; replaceNext = false;
    request("PUT", { state: tag(c.S), owner: c.S.owner, replace: replace }, { keepalive: keepalive }).then(function (res) {
      took(res); sent = mark;
      if (res.state && (res.stale || mark === edits)) {
        c.adopt(tag(res.state));
        if ((refresh || res.stale) && (res.stale || calm())) c.render();
      } else tag(c.S);
    }, function (why) {
      if (replace) replaceNext = true;
      setProblem(why);
      // a lost connection heals by itself: try again, less and less often
      if (why === "offline") { retry = Math.min((retry || 5000) * 2, 120000); timer = setTimeout(push, retry); }
    }).then(function () {
      busy = false;
      if (again) { again = false; push(); }
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); if (edits !== sent) push(false, true); }
    // back after a while: another device may have moved on in the meantime
    else if (hiddenAt && Date.now() - hiddenAt > 30000 && course()) push(true);
  });
  window.addEventListener("pagehide", function () { if (edits !== sent) push(false, true); });
  window.addEventListener("online", function () { if (problem === "offline" && course()) push(true); });

  // a report opens beside the course, so a quiz in progress is not lost
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/report?"]');
    if (a) { a.target = "_blank"; a.rel = "noopener"; }
  });

  window.COURSE_HOST = {
    name: "Electricademy",
    homeHref: LANDING,
    homeLabel: "חזרה ל־Electricademy",
    canStore: functional,
    canLoadPhotos: functional,
    storageHref: LANDING + "#progress",
    storageLabel: "להפעלת שמירה",
    privacyHtml: '<p>ההתקדמות בקורס נשמרת בחשבון Electricademy שלכם: המקטעים שקראתם, ציוני המבחנים, התרגולים, מצב הכרטיסיות והשם שהקלדתם לרשומת הסיום. כך אפשר להמשיך מכל מכשיר. עותק בדפדפן הזה נשמר רק אם אישרתם עוגיות פונקציונליות, ותמונות הפתיחה של הפרקים נטענות מ־Unsplash באותו תנאי. פירוט ב<a href="/privacy">מדיניות הפרטיות</a> וב<a href="/cookies">מדיניות העוגיות</a>.</p>',
    status: function () {
      if (problem === "signin") return { text: "התנתקת מהחשבון, וההתקדמות לא נשמרת.", href: "/login?callbackUrl=" + encodeURIComponent(LANDING), label: "להתחבר שוב" };
      if (problem === "locked") return { text: "הקורס פתוח למנויי Pro, וההתקדמות לא נשמרת.", href: LANDING, label: "לפרטים" };
      if (problem === "rejected") return { text: "ההתקדמות לא נשמרה בחשבון. רעננו את הדף." };
      if (problem === "offline") return { text: "אין חיבור לשרת. ההתקדמות תישמר בחשבון כשהחיבור יחזור." };
      // inside the site's own player, the player has this link
      if (/[?&]embed=1/.test(location.search)) return null;
      return { text: "מצאתם טעות?", href: "/report?about=course:building-maintenance&spot=" + encodeURIComponent(location.hash), label: "ספרו לנו (בכרטיסייה חדשה)" };
    },
    sync: {
      /* Before the first screen: bring the account copy. A browser copy with progress goes up first and comes back merged. */
      load: function (local) {
        var c = course();
        var mine = c.hasProgress(local);
        return (mine ? request("PUT", { state: local, owner: local.owner }, { timeout: 7000 }) : request("GET", null, { timeout: 7000 })).then(function (res) {
          took(res);
          // something was already done on this page while the answer was on its way: keep it, and merge
          if (edits) { tag(local); push(true); return null; }
          if (res.state) return tag(res.state);
          tag(local);
          return null;
        }, function (why) {
          // no answer: start from the browser copy. Everything is sent, and merged, once the server answers.
          epoch = local.epoch || 0; owner = local.owner;
          if (mine) edits++;
          setProblem(why);
          if (why === "offline") timer = setTimeout(function () { push(true); }, 8000);
          return null;
        });
      },
      /* On every change. A short wait gathers a burst of changes into one request, but a long run of them
         (grading flashcards one after another) still goes out every few seconds. A reset goes out at once. */
      save: function (state, opts) {
        edits++;
        if (opts && opts.replace) { replaceNext = true; push(); return; }
        if (!waiting) waiting = Date.now();
        clearTimeout(timer); timer = setTimeout(push, Math.max(0, Math.min(1500, waiting + 8000 - Date.now())));
      }
    }
  };
})();
