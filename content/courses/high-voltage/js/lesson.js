/* course engine · chapter page, lesson reader, content blocks */
(function () {
  "use strict";
  var C = window.COURSE, md = C.md, esc = C.esc;
  var TAGS = C.cfg.tags; /* key -> [label, tone]; tone is one of bad | info | neutral | ok */
  var CALL = { def: ["הגדרה", "book"], field: ["דוגמה מהשטח", C.cfg.caseIcon], mistake: ["טעות נפוצה", "warn"], law: ["מה הדין אומר", "law"], safety: ["בטיחות", "shield"], tip: ["כלל אצבע", "bulb"] };
  Object.keys(C.cfg.callouts).forEach(function (k) { if (CALL[k]) CALL[k][0] = C.cfg.callouts[k]; });
  var LET = ["א", "ב", "ג", "ד", "ה", "ו"];
  C.LET = LET;

  C.block = function (b, ch, k) {
    switch (b.t) {
      case "p": return "<p>" + md(b.x) + "</p>";
      case "ul": case "ol": return "<" + b.t + ">" + b.items.map(function (i) { return "<li>" + md(i) + "</li>"; }).join("") + "</" + b.t + ">";
      case "table":
        return '<div class="tbl" role="region" tabindex="0" aria-label="' + esc(b.caption || "טבלה") + '"><table>' + (b.caption ? "<caption>" + md(b.caption) + "</caption>" : "") +
          "<thead><tr>" + b.head.map(function (h) { return '<th scope="col">' + md(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          b.rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i === 0 ? '<th scope="row" style="font-weight:500">' + md(c) + "</th>" : "<td>" + md(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
      case "formula": return '<div class="formula"><div class="f" dir="ltr" lang="en">' + esc(b.f) + '</div><div class="lg">' + md(b.legend) + "</div></div>";
      case "callout":
        var c = CALL[b.kind] || CALL.def;
        return '<aside class="callout ' + esc(b.kind) + '"><div class="h">' + C.svg(c[1]) + esc(b.title || c[0]) + "</div>" + md(b.x) + "</aside>";
      case "example":
        return '<section class="example"><div class="h">' + C.svg(C.cfg.caseIcon, ' style="width:20px;height:20px"') + "דוגמה פתורה: " + md(b.title) + "</div><ol>" + b.steps.map(function (s) { return "<li>" + md(s) + "</li>"; }).join("") + '</ol><div class="res">' + md(b.result) + "</div></section>";
      case "freq":
        return '<div class="tbl freq" role="region" tabindex="0" aria-label="' + esc(C.cfg.freqLabel) + '"><table><thead><tr>' + C.cfg.freqHead.map(function (x) { return '<th scope="col">' + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          b.rows.map(function (r) {
            var src = r.src && ch ? (ch.sources || []).filter(function (s) { return s.id === r.src; })[0] : null;
            return '<tr><th scope="row" style="font-weight:500">' + md(r.task) + "</th><td>" + md(r.every) + "</td><td>" + md(r.who) + '</td><td><span class="t t-' + (TAGS[r.tag] || ["", "neutral"])[1] + '">' + esc((TAGS[r.tag] || [r.tag])[0]) + "</span>" + (src ? '<br><a class="small" href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(r.src) + "</a>" : "") + "</td></tr>";
          }).join("") + "</tbody></table></div>";
      case "check": return C.checkBlock(b, k);
      default: return "";
    }
  };
  C.checkBlock = function (b, k) {
    return '<section class="check" data-check="' + k + '"><div class="q"><span class="muted small" style="display:block;font-weight:400">שאלת בדיקה · בלי ציון</span>' + md(b.q) + '</div><div class="opts">' +
      b.options.map(function (o, i) { return '<button class="opt" data-i="' + i + '"><span class="k">' + LET[i] + '.</span><span class="x">' + md(o) + '</span><span class="st"></span></button>'; }).join("") + '</div><div class="fbw" aria-live="polite"></div></section>';
  };
  C.wireChecks = function (root, blocks) {
    C.$$("[data-check]", root).forEach(function (el) {
      var b = blocks[Number(el.getAttribute("data-check"))];
      el.addEventListener("click", function (e) {
        var o = e.target.closest(".opt"); if (!o || o.disabled) return;
        var i = Number(o.dataset.i); var ok = i === b.answer;
        C.$$(".opt", el).forEach(function (x, j) {
          x.disabled = true;
          if (j === b.answer) { x.classList.add("right"); C.$(".st", x).innerHTML = C.svg("check", ' style="width:16px;height:16px"') + "נכון"; }
          else if (j === i) { x.classList.add("wrong"); C.$(".st", x).innerHTML = C.svg("x", ' style="width:16px;height:16px"') + "הבחירה שלך"; }
          else x.classList.add("dim");
        });
        var extra = !ok && b.wrong && b.wrong[i] ? "<p>" + md(b.wrong[i]) + "</p>" : "";
        C.$(".fbw", el).innerHTML = '<div class="fb ' + (ok ? "ok" : "no") + '"><div class="v">' + (ok ? "נכון" : "לא מדויק") + "</div>" + extra + "<p style=\"margin:0\">" + md(b.explain) + '</p><button class="link-btn" data-retry>לנסות שוב</button></div>';
        C.$("[data-retry]", el).onclick = function () {
          C.$$(".opt", el).forEach(function (x) { x.disabled = false; x.className = "opt"; C.$(".st", x).innerHTML = ""; });
          C.$(".fbw", el).innerHTML = ""; C.$(".opt", el).focus();
        };
      });
    });
  };

  function segBar(n, cur, done) {
    var h = '<div class="segs" role="img" aria-label="' + (cur + 1) + " מתוך " + n + '" style="grid-template-columns:repeat(' + n + ',minmax(0,1fr))">';
    for (var i = 0; i < n; i++) h += "<i class=\"" + (i === cur ? "c" : (done ? done(i) : i < cur) ? "d" : "") + '"></i>';
    return h + "</div>";
  }
  C.segBar = segBar;
  function chEyebrow(ch) { return '<div class="eyebrow">' + (C.sysColor[ch.id] ? '<span class="sw" style="background:' + C.sysColor[ch.id] + '"></span>' : "") + "פרק " + ch.id + "/" + C.cfg.chapterCount + " · " + esc(ch.title) + "</div>"; }
  C.chEyebrow = chEyebrow;
  function getCh(main, id) {
    var ch = C.chapters[Number(id)];
    if (!ch) { C.shell({ back: "#/chapters", title: "פרק " + id }); main.innerHTML = '<div class="wrap"><h1>הפרק עדיין בהכנה</h1><p>הפרק יתווסף בקרוב.</p><p><a href="#/chapters">לכל הפרקים</a></p></div>'; return null; }
    return ch;
  }
  C.getCh = getCh;

  /* chapter page */
  C.route("/ch/:id", function (main, p) {
    var ch = getCh(main, p.id); if (!ch) return;
    var st = C.chapterStatus(ch);
    var S = C.S;
    var nextSeg = (ch.segments || []).findIndex(function (s, i) { return !S.segDone[C.segKey(ch.id, i)]; });
    C.shell({ back: "#/chapters", backLabel: "לכל הפרקים", title: "פרקים", tag: "פרק " + ch.id + "/" + C.cfg.chapterCount, nav: "chapters", chId: ch.id });
    var ph = C.photos && C.photos[ch.id], hero = "";
    if (ph) { var u = "https://images.unsplash.com/photo-" + ph[0] + "?auto=format&fit=crop&q=70&w="; var ref = "?utm_source=" + encodeURIComponent(C.cfg.site) + "&utm_medium=referral";
      hero = '<figure class="hero"><img src="' + u + '900&h=394" srcset="' + u + '600&h=263 600w, ' + u + '900&h=394 900w, ' + u + '1400&h=612 1400w" sizes="(min-width:1000px) 700px, 100vw" alt="" loading="lazy" decoding="async"><figcaption>צילום: <a href="https://unsplash.com/@' + ph[2] + ref + '" target="_blank" rel="noopener">' + esc(ph[1]) + '</a> / <a href="https://unsplash.com/' + ref + '" target="_blank" rel="noopener">Unsplash</a></figcaption></figure>'; }
    var h = '<div class="wrap stack">' + hero + chEyebrow(ch) + "<h1>" + esc(ch.title) + '</h1><p class="muted" style="margin:0">כ־' + ch.minutes + " דקות · אפשר לעצור בכל מקטע ולהמשיך אחר כך</p>";
    h += '<section><h2 class="small muted" style="margin:8px 0 4px;font-size:.95rem">בסוף הפרק אפשר יהיה</h2><ol style="margin:0;padding-inline-start:22px">' + ch.objectives.map(function (o) { return "<li>" + md(o) + "</li>"; }).join("") + "</ol></section>";
    h += '<nav class="list" aria-label="תחנות הפרק">';
    var lessonOn = st.done < st.segs;
    h += '<a href="#/ch/' + ch.id + "/s/" + ((nextSeg < 0 ? 0 : nextSeg) + 1) + '/1"' + (lessonOn ? ' class="hl"' : "") + '><span class="station ' + (st.done === st.segs ? "done" : lessonOn ? "on" : "") + '">' + (st.done === st.segs ? C.svg("check", ' style="width:18px"') : "1") + '</span><span class="grow"><span class="t">לימוד</span><span class="s">' + st.segs + " מקטעים · " + ch.segments.reduce(function (a, s) { return a + (s.minutes || 6); }, 0) + ' דק׳</span></span><span class="small" style="font-weight:700;color:var(--link)">' + st.done + " מתוך " + st.segs + "</span></a>";
    (ch.practice || []).forEach(function (pr, i) {
      var d = S.practice[ch.id + "-" + i];
      h += '<a href="#/ch/' + ch.id + "/p/" + (i + 1) + '"><span class="station ' + (d ? "done" : "") + '">' + (d ? C.svg("check", ' style="width:18px"') : "2") + '</span><span class="grow"><span class="t">תרגול: ' + esc(pr.title) + '</span><span class="s">' + C.practiceLabel(pr.type) + " · " + (pr.minutes || 8) + " דק׳</span></span></a>";
    });
    var q = S.quiz[ch.id];
    h += '<a href="#/ch/' + ch.id + '/quiz"><span class="station ' + (st.passed ? "done" : "") + '">' + (st.passed ? C.svg("check", ' style="width:18px"') : "3") + '</span><span class="grow"><span class="t">מבחן הפרק</span><span class="s">10 שאלות מתוך מאגר של ' + (ch.quiz || []).length + " · ציון עובר 80%</span></span>" + (q ? '<span class="chip ' + (st.passed ? "ok" : "") + '">' + q.best + "%</span>" : "") + "</a>";
    h += '<a href="#/cards/' + ch.id + '" style="border-top:1.5px solid var(--text);background:var(--bg)"><span class="station" style="border:0">' + C.svg("cards", ' style="width:22px"') + '</span><span class="grow"><span class="t">כרטיסיות הפרק</span><span class="s">' + (ch.cards || []).length + " כרטיסיות · מצטרפות לחזרה היומית אחרי המקטע הראשון</span></span></a>";
    h += "</nav>";
    if (ch.caseArtifact) h += '<div class="callout field"><div class="h">' + C.svg(C.cfg.caseIcon) + esc(C.cfg.caseLabel) + "</div>" + md("בפרק הזה מכינים עבור " + (C.caseStudy ? C.caseStudy.name : C.cfg.caseLabel) + ": " + ch.caseArtifact + ".") + (C.caseStudy ? ' <a href="#/case">' + esc(C.cfg.caseLink) + "</a>" : "") + "</div>";
    h += '<details><summary>מקטעי הפרק</summary><ol class="list" style="padding:0;margin:0">' + ch.segments.map(function (s, i) {
      var d = S.segDone[C.segKey(ch.id, i)];
      return '<a href="#/ch/' + ch.id + "/s/" + (i + 1) + '/1"><span class="numbox" style="width:36px;height:36px;font-size:.95rem">' + (i + 1) + '</span><span class="grow"><span class="t">' + md(s.title) + '</span><span class="s">' + (s.minutes || 6) + " דק׳" + (d ? " · הושלם" : "") + "</span></span></a>";
    }).join("") + "</ol></details>";
    if (ch.sources && ch.sources.length) h += '<details><summary>מקורות הפרק · נכון ל־' + esc(ch.asOf) + "</summary><ul class=\"small\">" + ch.sources.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a>" + (s.note ? " · " + md(s.note) : "") + " <span class=\"muted\">(" + esc(s.id) + ")</span></li>"; }).join("") + "</ul></details>";
    h += "</div>";
    main.innerHTML = h;
  });

  /* lesson reader: #/ch/7/s/2/3 ; screen index past the last = summary */
  C.route("/ch/:id/s/:seg/:scr", function (main, p) {
    var ch = getCh(main, p.id); if (!ch) return;
    var si = Math.max(0, Math.min(ch.segments.length - 1, Number(p.seg) - 1));
    var sg = ch.segments[si];
    var n = sg.screens.length;
    var ki = Math.max(0, Math.min(n, Number(p.scr) - 1));
    var S = C.S;
    var key = C.segKey(ch.id, si);
    S.seen[key] = Math.max(S.seen[key] || 0, ki + 1);
    if (ki < n) S.last = { ch: ch.id, seg: si, scr: ki, t: Date.now() };
    var isSummary = ki === n;
    if (isSummary) { S.segDone[key] = Date.now(); if (S.last && S.last.ch === ch.id && S.last.seg === si) { var ns = si + 1 < ch.segments.length ? si + 1 : null; S.last = ns != null ? { ch: ch.id, seg: ns, scr: 0, t: Date.now() } : S.last; } }
    C.save();
    var base = "#/ch/" + ch.id + "/s/";
    C.shell({ back: "#/ch/" + ch.id, backLabel: "חזרה לדף הפרק", title: ch.title, docTitle: sg.title, footer: true, chId: ch.id });
    var h = '<div class="wrap lesson">';
    h += '<div class="stack" style="gap:6px">' + segBar(n + 1, ki) + '<div class="eyebrow">מקטע ' + (si + 1) + " מתוך " + ch.segments.length + " · " + md(sg.title) + " · כ־" + (sg.minutes || 6) + " דק׳</div></div>";
    var prev, next, nextLabel;
    if (!isSummary) {
      var sc = sg.screens[ki];
      if (ki === 0) h += '<p class="muted" style="margin:0;font-size:1.02rem;border-inline-start:3px solid var(--accent);padding-inline-start:10px">' + md(sg.hook) + "</p>";
      h += "<h1>" + md(sc.title) + "</h1>";
      var figId = C.figPlace && C.figPlace[ch.id + "." + (si + 1) + "." + (ki + 1)];
      h += sc.blocks.map(function (b, k) { return C.block(b, ch, k) + (k === 0 && figId ? C.figureHTML(figId) : ""); }).join("");
      prev = ki > 0 ? base + (si + 1) + "/" + ki : si > 0 ? base + si + "/" + (ch.segments[si - 1].screens.length + 1) : "#/ch/" + ch.id;
      next = base + (si + 1) + "/" + (ki + 2);
      nextLabel = ki + 1 === n ? "לסיכום המקטע" : "הבא";
    } else {
      h += "<h1>סיכום: " + md(sg.title) + "</h1>";
      h += '<section class="summary"><h2>שלוש נקודות לזכור</h2><ul>' + sg.summary.map(function (s) { return "<li>" + md(s) + "</li>"; }).join("") + "</ul></section>";
      h += '<section class="tomorrow"><strong>מחר בעבודה.</strong> ' + md(sg.tomorrow) + "</section>";
      prev = base + (si + 1) + "/" + n;
      if (si + 1 < ch.segments.length) { next = base + (si + 2) + "/1"; nextLabel = "למקטע הבא"; }
      else if (ch.practice && ch.practice.length) { next = "#/ch/" + ch.id + "/p/1"; nextLabel = "לתרגול"; }
      else { next = "#/ch/" + ch.id + "/quiz"; nextLabel = "למבחן הפרק"; }
    }
    h += "</div>";
    h += '<div class="footer-bar"><div class="in"><a class="btn" href="' + prev + '">הקודם</a><a class="btn primary" href="' + next + '" id="nextBtn">' + nextLabel + C.svg("next") + "</a></div></div>";
    main.innerHTML = h;
    if (!isSummary) C.wireChecks(main, sg.screens[ki].blocks);
  });
  C.route("/ch/:id/s/:seg", function (main, p) { C.go("#/ch/" + p.id + "/s/" + p.seg + "/1"); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest("input,textarea,select,button,[contenteditable]") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!/^#\/ch\/\d+\/s\//.test(location.hash)) return;
    var bar = C.$(".footer-bar"); if (!bar) return;
    if (e.key === "ArrowLeft") { var n = C.$("#nextBtn"); if (n) location.hash = n.getAttribute("href"); }
    if (e.key === "ArrowRight") { var pv = C.$(".footer-bar .btn:not(.primary)"); if (pv) location.hash = pv.getAttribute("href"); }
  });
})();
