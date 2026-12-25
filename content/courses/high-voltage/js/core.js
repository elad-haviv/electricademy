/* course engine · core: data registry, storage, markup, router, shell */
(function () {
  "use strict";
  /* All course-specific settings live in content/course.js (window.COURSE_CONFIG). Defaults below. */
  var CFG = window.COURSE_CONFIG || {};
  (function (d) { Object.keys(d).forEach(function (k) { if (CFG[k] === undefined) CFG[k] = d[k]; }); })({
    key: "course", brand: "קורס", brandSub: "", title: "קורס", tagline: "", hours: 0, chapterCount: 0, parts: [], chapterColor: {},
    quizPass: 80, quizDraw: 10, finalPass: 70, finalDraw: 40, finalMinutes: 60, finalCovers: 0,
    caseLabel: "המקרה המלווה", caseLink: "לנתוני המקרה", caseBlurb: "הנתונים שמלווים את כל התרגילים", caseIcon: "case",
    caseIntro: "מקרה בדוי שמלווה את הקורס. הנתונים נועדו להמחשה ומשמשים בדוגמאות, בתרגולים ובמבחנים.",
    finalCaseLead: "השאלות עוסקות במקרה שלא פגשתם בקורס:", finalCaseTitle: "המקרה", finalCardNote: " על מקרה שלא פגשתם",
    tags: {}, tagsNeedSource: [], freqHead: ["פעולה", "תדירות", "מי מבצע", "מקור"], freqLabel: "טבלת תדירויות", callouts: {},
    about: {}, site: "course"
  });
  if (!CFG.chapterCount) CFG.chapterCount = CFG.parts.reduce(function (m, p) { return Math.max(m, p.to); }, 0);
  if (!CFG.finalCovers) CFG.finalCovers = Math.max(1, CFG.chapterCount - 1);
  if (!CFG.fullTitle) CFG.fullTitle = CFG.brand + " · " + CFG.title;
  var C = (window.COURSE = {
    chapters: {}, files: [], version: "dev", caseStudy: null, finalExam: null, routes: {}, cfg: CFG,
    parts: CFG.parts, sysColor: {}
  });
  Object.keys(CFG.chapterColor).forEach(function (k) { var v = CFG.chapterColor[k]; C.sysColor[k] = typeof v === "number" ? "var(--cat" + v + ")" : v; });
  C.chapter = function (d) { C.chapters[d.id] = d; };
  C.setCase = function (c) { C.caseStudy = c; };
  C.final = function (f) { C.finalExam = f; };
  C.list = function () { return Object.keys(C.chapters).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return C.chapters[k]; }); };

  /* ---------- storage ---------- */
  var KEY = CFG.key + ".v1", SKEY = KEY + ".settings";
  var H = (C.host = window.COURSE_HOST || null);
  C.canStore = function () { return !H || !H.canStore || H.canStore(); };
  function blank() { return { v: 1, seen: {}, segDone: {}, last: null, quiz: {}, practice: {}, cards: {}, newToday: { d: "", n: 0 }, final: null, diag: null, name: "", started: Date.now() }; }
  var S;
  /* A host can keep the progress in the learner's account (H.sync). The copy in this browser is then only a buffer. */
  var SYNC = (H && H.sync) || null;
  C.synced = !!SYNC;
  function fill(o) { var b = blank(); Object.keys(b).forEach(function (k) { if (o[k] === undefined) o[k] = b[k]; }); return o; }
  function keep() { if (!C.canStore()) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
  try { S = JSON.parse((C.canStore() && localStorage.getItem(KEY)) || "null") || blank(); } catch (e) { S = blank(); }
  fill(S);
  C.S = S;
  /* opts.replace: the account copy is replaced, not merged (reset). */
  C.save = function (opts) { keep(); if (SYNC) SYNC.save(S, opts || {}); };
  /* Replaces the state in place (so references to C.S stay valid) without sending it anywhere. */
  C.adopt = function (d) {
    Object.keys(S).forEach(function (k) { delete S[k]; });
    Object.keys(d).forEach(function (k) { S[k] = d[k]; });
    fill(S); keep();
  };
  C.hasProgress = function (s) {
    s = s || S;
    return !!(s.final || s.diag || s.name || [s.seen, s.segDone, s.quiz, s.practice, s.cards].some(function (o) { return o && Object.keys(o).length > 0; }));
  };
  C.settings = (function () { try { return JSON.parse((C.canStore() && localStorage.getItem(SKEY)) || "{}"); } catch (e) { return {}; } })();
  C.saveSettings = function () {
    if (C.canStore()) try { localStorage.setItem(SKEY, JSON.stringify(C.settings)); } catch (e) { /* ignore */ }
    document.documentElement.setAttribute("data-theme", C.settings.theme || "auto");
    document.documentElement.style.setProperty("--fs", C.settings.fs || 1);
  };
  C.reset = function () { C.adopt(blank()); C.save({ replace: true }); };
  C.exportCode = function () { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); };
  C.importCode = function (code) {
    var d = JSON.parse(decodeURIComponent(escape(atob(String(code).trim()))));
    if (!d || d.v !== 1) throw new Error("bad");
    C.adopt(d);
    C.save();
  };

  /* ---------- utilities ---------- */
  C.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  /* a number with its unit; a unit in Latin letters stays to the right of the number */
  C.qty = function (num, unit) {
    unit = unit || "";
    if (/[א-ת]/.test(unit)) return '<bdi dir="ltr">' + C.esc(num) + "</bdi> " + C.esc(unit);
    return '<bdi dir="ltr">' + C.esc(num) + (unit === "%" ? "" : " ") + C.esc(unit) + "</bdi>";
  };
  C.md = function (s) {
    var h = C.esc(s);
    h = h.replace(/`([^`]+)`/g, function (_, x) { return '<span class="ltr num" dir="ltr">' + x + "</span>"; });
    h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    h = h.replace(/\[\[([^\]]+)\]\]/g, function (_, t) { return '<button type="button" class="gl" data-term="' + t + '">' + t + "</button>"; });
    h = h.replace(/(^|[^\w>"])(כ?־?)?(₪\s?[\d,.]+(?:\s?(?:מיליון|אלף))?)/g, function (m, pre, k, amt) { return pre + (k || "") + '<bdi dir="ltr" class="num">' + amt + "</bdi>"; });
    return h;
  };
  C.ils = function (n) { return "₪" + Math.round(n).toLocaleString("en-US"); };
  C.fmtNum = function (n, d) { return Number(n).toLocaleString("en-US", { maximumFractionDigits: d == null ? 1 : d }); };
  C.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  C.today = function () { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  C.dayNum = function () { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000); };
  C.evalExpr = function (expr, scope) {
    var keys = Object.keys(scope);
    return new Function(keys.join(","), "return (" + expr + ");").apply(null, keys.map(function (k) { return scope[k]; }));
  };
  C.live = function (msg) { var el = document.getElementById("live"); el.textContent = ""; setTimeout(function () { el.textContent = msg; }, 50); };
  C.toast = function (msg) { var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); };
  C.$ = function (sel, root) { return (root || document).querySelector(sel); };
  C.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var I = (C.icon = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    chapters: '<rect x="4" y="4" width="16" height="16"/><path d="M4 9h16M9 9v11"/>',
    cards: '<rect x="3" y="7" width="14" height="13"/><path d="M7 7V4h14v13h-4"/>',
    book: '<path d="M5 4h13v16H5z"/><path d="M9 8h5M9 12h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    back: '<path d="M9 5l7 7-7 7"/>',
    next: '<path d="M15 5l-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v0"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v0"/>',
    building: '<path d="M4 21V5l8-2v18M12 9l8 2v10M2 21h20"/>',
    case: '<rect x="5" y="4" width="14" height="17"/><path d="M9 4V2.5h6V4M9 10h6M9 14h6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0012 3z"/>',
    law: '<path d="M12 3v18M5 7h14M7 7l-3 7h6zM17 7l-3 7h6zM8 21h8"/>',
    flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>'
  });
  C.svg = function (name, extra) { return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + (I[name] || "") + "</svg>"; };

  /* ---------- progress helpers ---------- */
  C.segKey = function (chId, si) { return chId + "." + (si + 1); };
  C.chapterStatus = function (ch) {
    var segs = ch.segments || [];
    var done = segs.filter(function (s, i) { return S.segDone[C.segKey(ch.id, i)]; }).length;
    var q = S.quiz[ch.id];
    var prac = (ch.practice || []).filter(function (p, i) { return S.practice[ch.id + "-" + i]; }).length;
    var passed = !!(q && q.best >= CFG.quizPass);
    return { segs: segs.length, done: done, quizBest: q ? q.best : null, passed: passed, practice: prac, practiceTotal: (ch.practice || []).length,
      started: done > 0 || !!q, complete: done === segs.length && passed };
  };
  C.chapterMinutesLeft = function (ch) {
    var st = C.chapterStatus(ch); var left = 0;
    (ch.segments || []).forEach(function (s, i) { if (!S.segDone[C.segKey(ch.id, i)]) left += s.minutes || 6; });
    (ch.practice || []).forEach(function (p, i) { if (!S.practice[ch.id + "-" + i]) left += p.minutes || 8; });
    /* what the chapter's own total leaves for the quiz and the flashcards */
    if (!st.passed) left += Math.max(12, (ch.minutes || 0) - (ch.segments || []).reduce(function (a, s) { return a + (s.minutes || 6); }, 0) - (ch.practice || []).reduce(function (a, p) { return a + (p.minutes || 8); }, 0));
    return left;
  };
  C.dueCards = function () {
    var today = C.dayNum(); var due = []; var fresh = [];
    C.list().forEach(function (ch) {
      var st = C.chapterStatus(ch);
      if (!st.done) return;
      (ch.cards || []).forEach(function (c) {
        var r = S.cards[c.id];
        if (!r) fresh.push({ c: c, ch: ch }); else if (r.due <= today) due.push({ c: c, ch: ch, r: r });
      });
    });
    if (S.newToday.d !== C.today()) S.newToday = { d: C.today(), n: 0 };
    var room = Math.max(0, 10 - S.newToday.n);
    due.sort(function (a, b) { return a.r.box - b.r.box || a.r.due - b.r.due; });
    var list = due.concat(fresh.slice(0, room)).slice(0, 15);
    return { list: list, dueCount: due.length, freshCount: fresh.length };
  };

  /* ---------- glossary ---------- */
  C.glossary = function () {
    var m = {};
    C.list().forEach(function (ch) { (ch.glossary || []).forEach(function (g) { if (!m[g.term]) m[g.term] = { term: g.term, en: g.en, def: g.def, ch: ch.id }; }); });
    return Object.keys(m).sort(function (a, b) { return a.localeCompare(b, "he"); }).map(function (k) { return m[k]; });
  };
  C.sheet = function (title, html, onClose) {
    var prev = document.activeElement;
    var bg = document.createElement("div"); bg.className = "sheet-bg";
    bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="sh"><h2 id="sh-t">' + C.esc(title) + '</h2><button class="ib" data-close aria-label="סגירה" style="color:var(--text)">' + C.svg("close") + "</button></div><div class=\"sb\">" + html + "</div></div>";
    function close() { bg.remove(); document.removeEventListener("keydown", key); if (prev && prev.focus) prev.focus(); if (onClose) onClose(); }
    function key(e) { if (e.key === "Escape") close(); }
    bg.addEventListener("click", function (e) { if (e.target === bg || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", key);
    document.body.appendChild(bg);
    C.$("[data-close]", bg).focus();
    return { el: bg, close: close };
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".gl"); if (!b) return;
    var t = b.getAttribute("data-term"); var g = C.glossary().filter(function (x) { return x.term === t; })[0];
    C.sheet(t, g ? "<p>" + C.md(g.def) + "</p>" + (g.en ? '<p class="muted small" lang="en" dir="ltr" style="text-align:end">' + C.esc(g.en) + "</p>" : "") + '<p><a href="#/glossary">לכל המילון</a></p>' : "<p>המונח לא נמצא במילון.</p>");
  });

  /* ---------- shell ---------- */
  /* The bar that leads back to the hosting site. H.status() may return { text, href?, label? } for its other end. */
  C.hostbar = function () {
    var hb = C.$("#hostbar"); if (!hb || !H) return;
    var st = H.status ? H.status() : C.canStore() ? null : { text: "ההתקדמות לא נשמרת.", href: H.storageHref, label: H.storageLabel };
    hb.innerHTML = '<div><a href="' + C.esc(H.homeHref) + '">' + C.svg("back") + C.esc(H.homeLabel) + "</a>" +
      (st ? '<span role="status">' + C.esc(st.text) + (st.href ? ' <a href="' + C.esc(st.href) + '">' + C.esc(st.label) + "</a>" : "") + "</span>" : "") + "</div>";
  };
  C.shell = function (opt) {
    opt = opt || {};
    if (H && H.homeHref) {
      var hb = C.$("#hostbar");
      if (!hb) { hb = document.createElement("nav"); hb.id = "hostbar"; hb.className = "hostbar"; hb.setAttribute("aria-label", H.name || "האתר המארח"); document.querySelector(".top").before(hb); }
      C.hostbar();
    }
    var top = C.$("#topbar");
    var left = opt.back
      ? '<a class="ib" href="' + opt.back + '" aria-label="' + C.esc(opt.backLabel || "חזרה") + '">' + C.svg(opt.closeIcon ? "close" : "back") + "</a>"
      : '<a class="brand" href="#/"><b>' + C.esc(CFG.brand) + "</b>" + (CFG.brandSub ? "<span>" + C.esc(CFG.brandSub) + "</span>" : "") + "</a>";
    top.innerHTML = left + (opt.title ? '<span class="title">' + C.esc(opt.title) + "</span>" : '<span class="spacer"></span>') +
      (opt.tag ? '<span class="tag" style="border-color:var(--on-brand);margin-inline-end:6px">' + C.esc(opt.tag) + "</span>" : "") +
      '<a class="ib" href="#/search" aria-label="חיפוש">' + C.svg("search") + "</a>" +
      '<button class="ib" id="aa" aria-label="גודל טקסט ותצוגה" style="font-weight:800;font-size:1.1rem">Aa</button>';
    C.$("#aa").onclick = C.openSettings;
    var due = C.dueCards();
    var n = due.list.length;
    var cur = opt.nav || "";
    function nl(href, key, label, icon, badge) {
      return '<a href="' + href + '"' + (cur === key ? ' aria-current="page"' : "") + ">" + C.svg(icon) + label + (badge ? '<span class="badge" aria-label="' + badge + ' כרטיסיות">' + badge + "</span>" : "") + "</a>";
    }
    C.$("#bnav").innerHTML = nl("#/", "home", "בית", "home") + nl("#/chapters", "chapters", "פרקים", "chapters") + nl("#/review", "review", "חזרה יומית", "cards", n) + nl("#/glossary", "glossary", "מילון", "book");
    C.renderRail(opt.chId);
    document.body.classList.toggle("has-footer", !!opt.footer);
    document.title = (opt.docTitle || opt.title ? (opt.docTitle || opt.title) + " · " : "") + CFG.brand;
  };
  C.renderRail = function (activeCh) {
    var h = "";
    var last = S.last && C.chapters[S.last.ch];
    if (last) h += '<a class="btn primary block" href="#/ch/' + last.id + "/s/" + (S.last.seg + 1) + "/" + (S.last.scr + 1) + '" style="flex-direction:column;align-items:flex-start;gap:0;padding:8px 12px;min-height:56px"><span style="font-weight:400;font-size:.85rem">המשך מאיפה שעצרת</span><span>פרק ' + last.id + " · " + C.esc(last.title) + "</span></a>";
    C.parts.forEach(function (p) {
      h += "<h2>" + p.id + " · " + p.title + "</h2>";
      for (var i = p.from; i <= p.to; i++) {
        var ch = C.chapters[i];
        if (!ch) { h += '<span class="ch" style="display:flex;flex:none;gap:8px;min-height:42px;height:auto;align-items:center;padding:4px 8px;border-top:1px solid var(--line);color:var(--muted)"><span class="n" style="flex:none">' + i + '</span><span class="t">' + C.esc((C.cfg.chapterTitles || [])[i - 1] || "") + '<br><span class="small">בהכנה</span></span></span>'; continue; }
        var st = C.chapterStatus(ch);
        var s = st.complete ? "הושלם" : st.quizBest != null ? st.quizBest + "%" : st.done ? st.done + "/" + st.segs : "";
        h += '<a class="ch" href="#/ch/' + i + '"' + (activeCh === i ? ' aria-current="page"' : "") + ">" + (C.sysColor[i] ? '<span class="sw" style="background:' + C.sysColor[i] + '"></span>' : "") + '<span class="n">' + i + '</span><span class="t">' + C.esc(ch.title) + '</span><span class="s">' + s + "</span></a>";
      }
    });
    var due = C.dueCards().list.length;
    h += '<div class="links"><a href="#/review"><span>חזרה יומית</span>' + (due ? '<span class="chip go">' + due + "</span>" : "") + '</a><a href="#/glossary">מילון מונחים</a>' + (C.caseStudy ? '<a href="#/case">' + C.esc(CFG.caseLabel) + "</a>" : "") + '<a href="#/progress">התקדמות ורשומת סיום</a><a href="#/about">על הקורס ונגישות</a></div>';
    C.$("#rail").innerHTML = h;
  };
  C.openSettings = function () {
    var st = C.settings;
    function opt(name, val, label, cur) { return '<button class="btn" data-' + name + '="' + val + '" aria-pressed="' + (String(cur) === String(val)) + '">' + label + "</button>"; }
    var fs = st.fs || 1, th = st.theme || "auto";
    var sh = C.sheet("תצוגה", '<h3>גודל טקסט</h3><div class="row">' + opt("fs", 1, "רגיל", fs) + opt("fs", 1.15, "גדול", fs) + opt("fs", 1.3, "גדול מאוד", fs) +
      '</div><h3>ערכת צבעים</h3><div class="row">' + opt("theme", "auto", "לפי המכשיר", th) + opt("theme", "light", "בהירה", th) + opt("theme", "dark", "כהה", th) + "</div>");
    sh.el.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-fs],button[data-theme]"); if (!b) return;
      if (b.dataset.fs) C.settings.fs = Number(b.dataset.fs); else C.settings.theme = b.dataset.theme;
      C.saveSettings();
      C.$$(b.dataset.fs ? "[data-fs]" : "[data-theme]", sh.el).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    });
    C.$$("[data-fs],[data-theme]", sh.el).forEach(function (b) { if (b.dataset.fs) b.setAttribute("aria-pressed", String(fs) === b.dataset.fs); });
  };

  /* ---------- router ---------- */
  C.route = function (pattern, fn) { C.routes[pattern] = fn; };
  C.go = function (h) { if (location.hash === h) C.render(); else location.hash = h; };
  C.render = function () {
    var h = location.hash.replace(/^#/, "") || "/";
    var path = h.split("?")[0]; var query = {};
    (h.split("?")[1] || "").split("&").forEach(function (kv) { if (kv) { var p = kv.split("="); query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ""); } });
    var parts = path.split("/").filter(Boolean);
    var keys = Object.keys(C.routes);
    for (var i = 0; i < keys.length; i++) {
      var pp = keys[i].split("/").filter(Boolean);
      if (pp.length !== parts.length) continue;
      var params = {}; var ok = true;
      for (var j = 0; j < pp.length; j++) {
        if (pp[j][0] === ":") params[pp[j].slice(1)] = decodeURIComponent(parts[j]);
        else if (pp[j] !== parts[j]) { ok = false; break; }
      }
      if (ok) {
        var main = C.$("#main");
        try { C.routes[keys[i]](main, params, query); }
        catch (e) { console.error(e); main.innerHTML = '<div class="wrap"><h1>משהו השתבש</h1><p>אירעה שגיאה בהצגת הדף.</p><p><a href="#/">לדף הבית</a></p></div>'; }
        if (!C.keepScroll) window.scrollTo(0, 0);
        C.keepScroll = false;
        var h1 = C.$("#main h1"); if (h1 && !C.noFocus) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
        C.noFocus = false;
        return;
      }
    }
    C.go("#/");
  };
  /* the skip link moves the focus; its #main must not reach the router */
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest(".skip")) return;
    e.preventDefault(); var m = C.$("#main"); m.setAttribute("tabindex", "-1"); m.focus(); m.scrollIntoView();
  });
  /* Nothing is drawn before boot has the chapters (and the account copy, on a host that keeps one). */
  window.addEventListener("hashchange", function () { if (C.ready) C.render(); });

  /* ---------- boot: load chapter files listed in content/manifest.js ---------- */
  C.boot = function () {
    var files = C.files || []; var left = files.length + (SYNC ? 1 : 0);
    function start() { C.ready = true; C.render(); }
    if (!left) return start();
    function done() { if (--left === 0) start(); }
    /* The account copy arrives before the first screen, so a learner never sees an older state flash by. */
    if (SYNC) SYNC.load(S).then(function (st) { if (st) C.adopt(st); }, function () {}).then(done);
    files.forEach(function (f) {
      var s = document.createElement("script");
      s.src = "content/" + f + "?v=" + C.version;
      s.onload = s.onerror = done;
      document.body.appendChild(s);
    });
  };
  if (!H && "serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
