/* course engine · chapter quiz, final exam, diagnostic */
(function () {
  "use strict";
  var C = window.COURSE, md = C.md, esc = C.esc, LET = ["א", "ב", "ג", "ד", "ה", "ו"];

  function pickVal(r) { var n = Math.floor((r[1] - r[0]) / r[2]) + 1; return r[0] + r[2] * Math.floor(Math.random() * n); }
  function fill(s, v) { return String(s || "").replace(/\{\{(\w+)\}\}/g, function (_, k) { return v[k] != null ? Number(v[k]).toLocaleString("en-US") : _; }); }
  /* prepare an item instance: shuffled options, numeric values */
  C.prepItem = function (it) {
    var x = { it: it, ans: null };
    if (it.type === "single" || it.type === "multi") x.order = C.shuffle(it.options.map(function (o, i) { return i; }));
    if (it.type === "order") { x.order = C.shuffle(it.items.map(function (o, i) { return i; })); if (x.order.every(function (v, i) { return v === i; })) x.order.reverse(); x.ans = x.order.slice(); }
    if (it.type === "match") { x.rights = C.shuffle(it.pairs.map(function (p, i) { return i; })); x.ans = {}; }
    if (it.type === "numeric") {
      x.v = {}; Object.keys(it.vars || {}).forEach(function (k) { x.v[k] = pickVal(it.vars[k]); });
      var s = Object.assign({ Math: Math }, x.v);
      x.correct = typeof it.answer === "number" ? it.answer : C.evalExpr(it.answer, s);
    }
    if (it.type === "multi") x.ans = [];
    return x;
  };
  C.qText = function (x) { return fill(x.it.q, x.v || {}); };
  C.answered = function (x) {
    var t = x.it.type;
    if (t === "single") return x.ans != null;
    if (t === "multi") return x.ans.length > 0;
    if (t === "order") return true;
    if (t === "match") return Object.keys(x.ans).length === x.it.pairs.length;
    if (t === "numeric") return x.ans != null && String(x.ans).trim() !== "";
  };
  C.grade = function (x) {
    var it = x.it, t = it.type;
    if (t === "single") return x.ans === it.answer;
    if (t === "multi") { var a = x.ans.slice().sort(), b = it.answer.slice().sort(); return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); }
    if (t === "order") return x.ans.every(function (v, i) { return v === i; });
    if (t === "match") return it.pairs.every(function (p, i) { return Number(x.ans[i]) === i; });
    if (t === "numeric") { var v = Number(String(x.ans).replace(/[,\s₪%]/g, "")); var tol = it.tol == null ? 0.02 : it.tol; return isFinite(v) && Math.abs(v - x.correct) <= Math.abs(x.correct) * tol + 1e-9; }
  };
  /* render the answer area; `locked` shows the solution */
  C.itemHTML = function (x, locked) {
    var it = x.it, h = "";
    if (it.stem) h += '<div class="stem">' + md(fill(it.stem, x.v || {})) + "</div>";
    h += '<p id="qq" style="font-weight:700;font-size:1.08rem">' + md(C.qText(x)) + "</p>";
    if (it.type === "single" || it.type === "multi") {
      if (it.type === "multi") h += '<p class="muted small" style="margin-top:-6px">אפשר לבחור יותר מתשובה אחת.</p>';
      h += '<div class="opts" role="group" aria-labelledby="qq">' + x.order.map(function (oi, k) {
        var on = it.type === "single" ? x.ans === oi : x.ans.indexOf(oi) >= 0;
        var right = it.type === "single" ? it.answer === oi : it.answer.indexOf(oi) >= 0;
        var cls = "opt", st = "";
        if (locked) { if (right) { cls += " right"; st = C.svg("check", ' style="width:16px"') + "התשובה הנכונה"; } else if (on) { cls += " wrong"; st = C.svg("x", ' style="width:16px"') + "הבחירה שלך"; } else cls += " dim"; }
        return '<button class="' + cls + '" data-o="' + oi + '" aria-pressed="' + on + '"' + (locked ? " disabled" : "") + '><span class="k">' + LET[k] + '.</span><span class="x">' + md(it.options[oi]) + '</span><span class="st">' + st + "</span></button>";
      }).join("") + "</div>";
    } else if (it.type === "order") {
      h += '<ol class="ord" style="padding:0;margin:0" aria-label="סדר נוכחי">' + x.ans.map(function (oi, k) {
        var ok = locked && oi === k;
        return '<li' + (locked ? ' style="border-color:' + (ok ? "var(--ok)" : "var(--bad)") + '"' : "") + '><strong>' + (k + 1) + '.</strong><span class="x">' + md(it.items[oi]) + "</span>" + (locked ? "" : '<span class="mv"><button data-up="' + k + '" aria-label="להזיז למעלה: ' + esc(it.items[oi]) + '"' + (k === 0 ? " disabled" : "") + ">" + C.svg("up", ' style="width:18px"') + '</button><button data-dn="' + k + '" aria-label="להזיז למטה: ' + esc(it.items[oi]) + '"' + (k === x.ans.length - 1 ? " disabled" : "") + ">" + C.svg("down", ' style="width:18px"') + "</button></span>") + "</li>";
      }).join("") + "</ol>";
      if (locked) h += '<p class="small" style="margin-top:8px"><strong>הסדר הנכון:</strong> ' + it.items.map(function (s, i) { return (i + 1) + ". " + md(s); }).join(" · ") + "</p>";
    } else if (it.type === "match") {
      h += '<div class="match">' + it.pairs.map(function (p, i) {
        var cur = x.ans[i]; var ok = locked && Number(cur) === i;
        return '<div class="pr"' + (locked ? ' style="border-color:' + (ok ? "var(--ok)" : "var(--bad)") + '"' : "") + '><label for="m' + i + '" style="font-weight:700">' + md(p[0]) + '</label><select id="m' + i + '" data-m="' + i + '"' + (locked ? " disabled" : "") + '><option value="">בחרו…</option>' + x.rights.map(function (ri) { return '<option value="' + ri + '"' + (String(cur) === String(ri) ? " selected" : "") + ">" + esc(it.pairs[ri][1]) + "</option>"; }).join("") + "</select>" + (locked && !ok ? '<span class="small">הנכון: ' + md(p[1]) + "</span>" : "") + "</div>";
      }).join("") + "</div>";
    } else if (it.type === "numeric") {
      h += '<div class="numin"><label class="sr" for="numa">התשובה</label><input id="numa" inputmode="decimal" autocomplete="off" value="' + esc(x.ans == null ? "" : x.ans) + '"' + (locked ? " disabled" : "") + "><span>" + esc(it.unit || "") + "</span></div>";
      if (locked) h += '<p class="small" style="margin-top:8px"><strong>התשובה:</strong> ' + C.qty(C.fmtNum(x.correct, 2), it.unit) + " (סטייה של עד " + Math.round((it.tol == null ? 0.02 : it.tol) * 100) + "% מתקבלת)</p>";
    }
    return h;
  };
  C.wireItem = function (root, x, onChange) {
    var it = x.it;
    C.$$("[data-o]", root).forEach(function (b) {
      b.onclick = function () {
        var o = Number(b.dataset.o);
        if (it.type === "single") x.ans = o; else { var k = x.ans.indexOf(o); if (k >= 0) x.ans.splice(k, 1); else x.ans.push(o); }
        C.$$("[data-o]", root).forEach(function (bb) { var oi = Number(bb.dataset.o); bb.setAttribute("aria-pressed", it.type === "single" ? x.ans === oi : x.ans.indexOf(oi) >= 0); });
        onChange();
      };
    });
    function mv(k, d) { var a = x.ans; var t = a[k]; a[k] = a[k + d]; a[k + d] = t; onChange(true, (d < 0 ? "[data-up=\"" : "[data-dn=\"") + (k + d) + "\"]"); }
    C.$$("[data-up]", root).forEach(function (b) { b.onclick = function () { mv(Number(b.dataset.up), -1); }; });
    C.$$("[data-dn]", root).forEach(function (b) { b.onclick = function () { mv(Number(b.dataset.dn), 1); }; });
    C.$$("[data-m]", root).forEach(function (s) { s.onchange = function () { if (s.value === "") delete x.ans[s.dataset.m]; else x.ans[s.dataset.m] = s.value; onChange(); }; });
    var n = C.$("#numa", root); if (n) { n.oninput = function () { x.ans = n.value; onChange(); }; }
  };
  C.feedbackHTML = function (x, ok) {
    var it = x.it; var extra = "";
    if (!ok && it.wrong && it.type === "single" && x.ans != null && it.wrong[x.ans]) extra = "<p>" + md(it.wrong[x.ans]) + "</p>";
    return '<div class="fb ' + (ok ? "ok" : "no") + '" tabindex="-1"><div class="v">' + (ok ? "נכון" : "לא מדויק") + "</div>" + extra + '<p style="margin:0">' + md(fill(it.explain, x.v || {})) + "</p></div>";
  };

  /* draw n items from a pool, keeping scenario groups together */
  C.drawItems = function (pool, n) {
    var units = []; var seen = {};
    pool.forEach(function (it) { if (it.group) { if (!seen[it.group]) { seen[it.group] = []; units.push(seen[it.group]); } seen[it.group].push(it); } else units.push([it]); });
    units = C.shuffle(units); var out = [];
    units.forEach(function (u) { if (out.length + u.length <= n) out = out.concat(u); });
    return out;
  };

  /* ----- chapter quiz ----- */
  C.route("/ch/:id/quiz", function (main, p, q) {
    var ch = C.getCh(main, p.id); if (!ch) return;
    var pool = ch.quiz || [];
    var only = q.retry ? (C.S.quiz[ch.id] && C.S.quiz[ch.id].missed) || [] : null;
    var items = (only && only.length ? pool.filter(function (it) { return only.indexOf(it.id) >= 0; }) : C.drawItems(pool, C.cfg.quizDraw)).map(C.prepItem);
    var i = 0, results = [], locked = false;
    C.shell({ back: "#/ch/" + ch.id, backLabel: "יציאה מהמבחן", closeIcon: true, title: "מבחן · " + ch.title, chId: ch.id });
    function draw(focusSel) {
      var x = items[i];
      var h = '<div class="wrap stack"><div class="qhead"><span>' + (only ? "תרגול הטעויות" : "מבחן הפרק") + "</span><span>שאלה " + (i + 1) + " מתוך " + items.length + "</span></div>" + C.segBar(items.length, i) + "<h1 class=\"sr\">שאלה " + (i + 1) + "</h1>";
      h += '<div id="qa">' + C.itemHTML(x, locked) + '</div><div id="fbw" aria-live="polite">' + (locked ? C.feedbackHTML(x, results[i]) + (x.it.seg ? '<p class="small"><a href="#/ch/' + ch.id + "/s/" + x.it.seg.split(".")[1] + '/1" target="_blank" rel="noopener">לפתוח את המקטע בלשונית חדשה</a></p>' : "") : "") + "</div>";
      h += '<div class="row"><button class="btn primary block" id="act"' + (!locked && !C.answered(x) ? " disabled" : "") + ">" + (locked ? (i + 1 < items.length ? "לשאלה הבאה" : "לתוצאות") : "בדיקה") + "</button></div></div>";
      main.innerHTML = h;
      if (!locked) C.wireItem(main, x, function (redraw, sel) { if (redraw) { C.noFocus = true; draw(sel); } else C.$("#act").disabled = !C.answered(x); });
      C.$("#act").onclick = function () {
        if (!locked) { results[i] = C.grade(x); locked = true; draw(); var f = C.$(".fb", main); if (f) f.focus(); }
        else { locked = false; i++; if (i < items.length) { draw(); C.$("#qq").setAttribute("tabindex", "-1"); C.$("#qq").focus(); } else finish(); }
      };
      if (focusSel) { var el = C.$(focusSel, main); if (el && !el.disabled) el.focus(); }
    }
    function finish() {
      var right = results.filter(Boolean).length; var pct = Math.round(right / items.length * 100);
      var missed = items.filter(function (x, k) { return !results[k]; }).map(function (x) { return x.it.id; });
      var rec = C.S.quiz[ch.id] || { best: 0, attempts: 0 };
      if (!only) { rec.best = Math.max(rec.best || 0, pct); rec.attempts = (rec.attempts || 0) + 1; rec.last = pct; rec.at = Date.now(); }
      rec.missed = missed; C.S.quiz[ch.id] = rec; C.save();
      var segs = {}; items.forEach(function (x, k) { if (!results[k] && x.it.seg) segs[x.it.seg] = true; });
      var pass = pct >= C.cfg.quizPass;
      var h = '<div class="wrap stack"><h1>' + (only ? "תרגול הטעויות הסתיים" : pass ? "עברת את מבחן הפרק" : "עוד לא עברת את מבחן הפרק") + '</h1><p class="score">' + pct + '%</p><p class="muted">' + right + " נכונות מתוך " + items.length + (only ? "" : " · הציון הטוב שלך: " + rec.best + "% · ציון עובר " + C.cfg.quizPass + "%") + "</p>";
      if (Object.keys(segs).length) h += '<section class="card framed"><h2 style="margin-top:0;font-size:1.1rem">כדאי לחזור על</h2><ul>' + Object.keys(segs).sort().map(function (s) { var sg = ch.segments[Number(s.split(".")[1]) - 1]; return '<li><a href="#/ch/' + ch.id + "/s/" + s.split(".")[1] + '/1">מקטע ' + s + (sg ? ": " + md(sg.title) : "") + "</a></li>"; }).join("") + "</ul></section>";
      h += '<div class="row">' + (missed.length ? '<a class="btn primary" href="#/ch/' + ch.id + '/quiz?retry=1&t=' + Date.now() + '">לתרגל רק את הטעויות</a>' : "") + '<a class="btn" href="#/ch/' + ch.id + "/quiz?t=" + Date.now() + '">מבחן חדש</a><a class="btn" href="#/ch/' + ch.id + '">לדף הפרק</a>' + (C.chapters[ch.id + 1] ? '<a class="btn" href="#/ch/' + (ch.id + 1) + '">לפרק הבא</a>' : "") + "</div></div>";
      main.innerHTML = h; C.renderRail(ch.id);
      C.$("h1", main).setAttribute("tabindex", "-1"); C.$("h1", main).focus();
    }
    if (!items.length) { main.innerHTML = '<div class="wrap"><h1>אין שאלות לתרגול</h1><p><a href="#/ch/' + ch.id + '/quiz">למבחן הפרק</a></p></div>'; return; }
    draw();
  });

  /* ----- final exam: 40 of the pool, feedback at the end ----- */
  C.route("/final", function (main) {
    var F = C.finalExam;
    C.shell({ back: "#/", title: "מבחן גמר", nav: "" });
    var rec = C.S.final;
    var ready = C.list().filter(function (ch) { return ch.id <= C.cfg.finalCovers && C.chapterStatus(ch).quizBest != null; }).length;
    var h = '<div class="wrap stack"><h1>מבחן גמר</h1>';
    if (!F) { main.innerHTML = h + "<p>מבחן הגמר עדיין בהכנה.</p></div>"; return; }
    var FC = F["case"] || F.building || {};
    h += "<p>" + Math.min(C.cfg.finalDraw, F.items.length) + " שאלות על כל הקורס, כ־" + C.cfg.finalMinutes + " דקות. " + (FC.name ? esc(C.cfg.finalCaseLead) + " " + md(FC.name) + ". " : "") + "המשוב מוצג בסוף, לפי נושא. ציון עובר " + C.cfg.finalPass + '%. אפשר לחזור ולשנות תשובות עד ההגשה.</p>' + (FC.intro ? '<section class="card framed"><h2 style="margin-top:0;font-size:1.1rem">' + esc(C.cfg.finalCaseTitle) + '</h2><p style="margin:0">' + md(FC.intro) + "</p></section>" : "");
    h += '<p class="muted small">ניגשתם למבחנים של ' + ready + " מתוך " + C.cfg.finalCovers + " הפרקים. מומלץ לגשת אחרי כולם, אבל זה לא חובה.</p>";
    if (rec) h += '<p>הציון הטוב שלך: <strong>' + rec.best + "%</strong></p>";
    var kept = loadExam(F);
    h += '<div class="row">' + (kept ? '<button class="btn primary" id="res">להמשיך את המבחן שהתחלת</button><button class="btn" id="go">להתחיל מבחן חדש</button>' : '<button class="btn primary" id="go">להתחיל את מבחן הגמר</button>') + "</div></div>";
    main.innerHTML = h;
    if (kept) C.$("#res").onclick = function () { runFinal(main, F, kept); };
    C.$("#go").onclick = function () { dropExam(); runFinal(main, F); };
  });
  /* An exam in progress survives leaving the page: in memory always, in this browser when storing is allowed. */
  var EKEY = C.cfg.key + ".v1.exam", exam = null;
  function dropExam() { exam = null; try { localStorage.removeItem(EKEY); } catch (e) { /* blocked */ } }
  function loadExam(F) {
    var d = exam;
    if (!d && C.canStore()) try { d = JSON.parse(localStorage.getItem(EKEY) || "null"); } catch (e) { d = null; }
    if (!d || !d.items || d.version !== C.version) return null;
    var byId = {}; F.items.forEach(function (it) { byId[it.id] = it; });
    var items = d.items.map(function (x) { return byId[x.id] && Object.assign({}, x, { it: byId[x.id] }); });
    return items.every(Boolean) ? { items: items, i: d.i, flags: d.flags || {} } : null;
  }
  function runFinal(main, F, kept) {
    var items = kept ? kept.items : C.drawItems(F.items, C.cfg.finalDraw).map(C.prepItem); var i = kept ? kept.i : 0; var flags = kept ? kept.flags : {};
    var FC = F["case"] || {};
    function keep() {
      exam = { version: C.version, i: i, flags: flags, items: items.map(function (x) { var o = Object.assign({}, x, { id: x.it.id }); delete o.it; return o; }) };
      if (C.canStore()) try { localStorage.setItem(EKEY, JSON.stringify(exam)); } catch (e) { /* storage full or blocked */ }
    }
    function draw() {
      keep();
      var x = items[i];
      var h = '<div class="wrap stack"><div class="qhead"><span>מבחן גמר</span><span>שאלה ' + (i + 1) + " מתוך " + items.length + "</span></div><h1 class=\"sr\">שאלה " + (i + 1) + "</h1>" + (FC.intro ? "<details><summary>" + esc(C.cfg.finalCaseTitle) + " " + md(FC.name || "") + "</summary><p>" + md(FC.intro) + "</p></details>" : "") + C.itemHTML(x, false);
      h += '<div class="row"><button class="btn" id="prev"' + (i === 0 ? " disabled" : "") + '>הקודמת</button><button class="btn" id="flag" aria-pressed="' + !!flags[i] + '">' + C.svg("flag") + (flags[i] ? "מסומנת לבדיקה" : "לסמן לבדיקה") + '</button><button class="btn primary" id="nx">' + (i + 1 < items.length ? "הבאה" : "לסקירה והגשה") + "</button></div>";
      h += '<details><summary>מפת השאלות</summary><div class="row" style="gap:6px">' + items.map(function (y, k) { return '<button class="btn" data-j="' + k + '" style="min-width:48px;padding:0 6px;' + (k === i ? "border-color:var(--link);" : "") + (C.answered(y) ? "background:var(--alt);" : "") + '" aria-label="שאלה ' + (k + 1) + (C.answered(y) ? ", נענתה" : "") + (flags[k] ? ", מסומנת" : "") + '">' + (k + 1) + (flags[k] ? "*" : "") + "</button>"; }).join("") + "</div></details></div>";
      main.innerHTML = h;
      C.wireItem(main, x, function (redraw, sel) { keep(); if (redraw) { C.noFocus = true; draw(); if (sel) { var e = C.$(sel, main); if (e) e.focus(); } } });
      C.$("#prev").onclick = function () { i--; draw(); };
      C.$("#flag").onclick = function () { flags[i] = !flags[i]; draw(); };
      C.$("#nx").onclick = function () { if (i + 1 < items.length) { i++; draw(); } else review(); };
      C.$$("[data-j]", main).forEach(function (b) { b.onclick = function () { i = Number(b.dataset.j); draw(); }; });
      window.scrollTo(0, 0);
    }
    function review() {
      var un = items.filter(function (y) { return !C.answered(y); }).length;
      var open = items.map(function (y, k) { return k; }).filter(function (k) { return !C.answered(items[k]) || flags[k]; });
      main.innerHTML = '<div class="wrap stack"><h1>סקירה לפני הגשה</h1><p>' + (un ? un + " שאלות עדיין בלי תשובה." : "כל השאלות נענו.") + " " + Object.keys(flags).filter(function (k) { return flags[k]; }).length + ' שאלות מסומנות לבדיקה.</p>' + (open.length ? '<div class="row" style="gap:6px">' + open.map(function (k) { return '<button class="btn" data-j="' + k + '" style="min-width:48px" aria-label="לשאלה ' + (k + 1) + (C.answered(items[k]) ? "" : ", בלי תשובה") + (flags[k] ? ", מסומנת" : "") + '">' + (k + 1) + (flags[k] ? "*" : "") + "</button>"; }).join("") + "</div>" : "") + '<div class="row"><button class="btn' + (un ? " primary" : "") + '" id="bk">' + (open.length ? "לשאלה הראשונה שברשימה" : "לחזור לשאלות") + '</button><button class="btn' + (un ? "" : " primary") + '" id="sub">להגיש</button></div></div>';
      C.$$("[data-j]", main).forEach(function (b) { b.onclick = function () { i = Number(b.dataset.j); draw(); }; });
      C.$("#bk").onclick = function () { i = open.length ? open[0] : 0; draw(); };
      C.$("#sub").onclick = submit;
    }
    function submit() {
      dropExam();
      var res = items.map(C.grade); var right = res.filter(Boolean).length; var pct = Math.round(right / items.length * 100);
      var by = {}; items.forEach(function (x, k) { var c = x.it.chapter; by[c] = by[c] || [0, 0]; by[c][1]++; if (res[k]) by[c][0]++; });
      var r = C.S.final || { best: 0, attempts: 0 }; r.best = Math.max(r.best, pct); r.attempts++; r.last = pct; r.at = Date.now(); C.S.final = r; C.save();
      var h = '<div class="wrap stack"><h1>' + (pct >= C.cfg.finalPass ? "עברת את מבחן הגמר" : "עוד לא עברת את מבחן הגמר") + '</h1><p class="score">' + pct + '%</p><p class="muted">' + right + " מתוך " + items.length + " · ציון עובר " + C.cfg.finalPass + "% · הציון הטוב שלך " + r.best + "%</p>";
      h += '<div class="tbl"><table><thead><tr><th scope="col">פרק</th><th scope="col">נכונות</th></tr></thead><tbody>' + Object.keys(by).sort(function (a, b) { return a - b; }).map(function (c) { var ch = C.chapters[c]; var v = by[c]; return '<tr><th scope="row" style="font-weight:500"><a href="#/ch/' + c + '">' + c + (ch ? " · " + esc(ch.title) : "") + "</a></th><td" + (v[0] < v[1] ? ' style="color:var(--bad);font-weight:700"' : "") + ">" + v[0] + " מתוך " + v[1] + "</td></tr>"; }).join("") + "</tbody></table></div>";
      h += "<h2>השאלות וההסברים</h2>" + items.map(function (x, k) { return '<details class="card"' + (res[k] ? "" : " open") + '><summary>' + (k + 1) + ". " + (res[k] ? "נכון" : "לא מדויק") + " · פרק " + x.it.chapter + "</summary>" + C.itemHTML(x, true) + C.feedbackHTML(x, res[k]) + "</details>"; }).join("");
      h += '<div class="row"><a class="btn primary" href="#/progress">לרשומת הסיום</a><a class="btn" href="#/final?t=' + Date.now() + '">מבחן חדש</a></div></div>';
      main.innerHTML = h; window.scrollTo(0, 0); C.$("h1", main).setAttribute("tabindex", "-1"); C.$("h1", main).focus();
    }
    draw();
  }

  /* ----- diagnostic (chapter 1) ----- */
  C.route("/diagnostic", function (main) {
    var ch = C.chapters[1]; C.shell({ back: "#/", title: "מבחן אבחון" });
    if (!ch || !ch.diagnostic) { main.innerHTML = '<div class="wrap"><h1>מבחן האבחון בהכנה</h1></div>'; return; }
    var items = ch.diagnostic.map(function (d, k) { return C.prepItem({ id: "d" + k, type: "single", q: d.q, options: d.options, answer: d.answer, explain: d.explain, chapter: d.chapter }); });
    var i = 0;
    function draw() {
      var x = items[i];
      main.innerHTML = '<div class="wrap stack"><div class="qhead"><span>מבחן אבחון · בלי ציון</span><span>שאלה ' + (i + 1) + " מתוך " + items.length + "</span></div>" + C.segBar(items.length, i) + "<h1 class=\"sr\">שאלה " + (i + 1) + "</h1>" + C.itemHTML(x, false) + '<div class="row"><button class="btn" id="skip">לא יודע/ת</button><button class="btn primary" id="nx"' + (C.answered(x) ? "" : " disabled") + ">הבאה</button></div></div>";
      C.wireItem(main, x, function () { C.$("#nx").disabled = !C.answered(x); });
      C.$("#skip").onclick = function () { x.ans = -1; nx(); };
      C.$("#nx").onclick = nx;
    }
    function nx() { i++; if (i < items.length) { draw(); C.$("#qq").setAttribute("tabindex", "-1"); C.$("#qq").focus(); } else done(); }
    function done() {
      var res = items.map(function (x) { return x.ans === x.it.answer; });
      var first = items.filter(function (x, k) { return !res[k]; }).map(function (x) { return x.it.chapter; }).sort(function (a, b) { return a - b; })[0] || 1;
      C.S.diag = { at: Date.now(), right: res.filter(Boolean).length }; C.save();
      var h = '<div class="wrap stack"><h1>תוצאות האבחון</h1><p class="score">' + res.filter(Boolean).length + " מתוך " + items.length + '</p><p>האבחון לא נשמר כציון. הוא מראה מאיפה כדאי להתחיל. הוא בודק חלק מהפרקים בלבד, ולכן כדאי לעבור גם על רשימת הפרקים.</p><a class="btn primary" href="#/ch/' + first + '">להתחיל בפרק ' + first + '</a><div class="list">' +
        items.map(function (x, k) { var c = C.chapters[x.it.chapter]; return '<a href="#/ch/' + x.it.chapter + '"><span class="station ' + (res[k] ? "done" : "") + '">' + (res[k] ? C.svg("check", ' style="width:18px"') : k + 1) + '</span><span class="grow"><span class="t">' + md(x.it.q) + '</span><span class="s">' + (res[k] ? "ידעת" : "מומלץ: ") + (res[k] ? "" : "פרק " + x.it.chapter + (c ? " · " + esc(c.title) : "")) + "</span>" + (res[k] ? "" : '<span class="s"><strong>התשובה:</strong> ' + md(x.it.options[x.it.answer]) + ". " + md(x.it.explain || "") + "</span>") + "</span></a>"; }).join("") + "</div></div>";
      main.innerHTML = h;
    }
    draw();
  });
})();
