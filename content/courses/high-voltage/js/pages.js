/* course engine · home, chapters, glossary, search, progress, case, about */
(function () {
  "use strict";
  var C = window.COURSE, md = C.md, esc = C.esc;
  var CFG = C.cfg, N = CFG.chapterCount;

  function totals() {
    var chs = C.list(); var done = 0, mins = 0;
    chs.forEach(function (ch) { var st = C.chapterStatus(ch); if (st.complete) done++; mins += C.chapterMinutesLeft(ch); });
    return { done: done, mins: mins, count: chs.length };
  }
  function hours(m) { return m < 90 ? m + " דקות" : "כ־" + Math.round(m / 60) + " שעות"; }
  function chRow(ch) {
    var st = C.chapterStatus(ch);
    var s = st.complete ? "הושלם" + (st.quizBest != null ? " · " + st.quizBest + "%" : "") : st.started ? "בלימוד · " + st.done + " מתוך " + st.segs + " מקטעים" + (st.quizBest != null ? " · מבחן " + st.quizBest + "%" : "") : "טרם התחיל · כ־" + ch.minutes + " דק׳";
    return '<a href="#/ch/' + ch.id + '"><span class="numbox">' + ch.id + '</span><span class="grow"><span class="t">' + (C.sysColor[ch.id] ? '<span class="sw" style="background:' + C.sysColor[ch.id] + ';margin-inline-end:6px"></span>' : "") + esc(ch.title) + '</span><span class="s">' + s + "</span></span>" + (st.complete ? '<span class="chip ok">הושלם</span>' : "") + "</a>";
  }

  C.route("/", function (main) {
    C.shell({ nav: "home" });
    var S = C.S, t = totals();
    var last = S.last && C.chapters[S.last.ch];
    var h = '<div class="wrap stack">';
    if (last) {
      var sg = last.segments[S.last.seg];
      h += '<section class="hero stack" style="gap:6px"><div class="row" style="justify-content:space-between"><span class="muted small">המשך מאיפה שעצרת</span><span class="tag">פרק ' + last.id + "/" + N + '</span></div><h1 style="margin:0">' + esc(last.title) + '</h1><p class="muted" style="margin:0">מקטע ' + (S.last.seg + 1) + " מתוך " + last.segments.length + " · " + md(sg ? sg.title : "") + '</p><a class="btn primary block" href="#/ch/' + last.id + "/s/" + (S.last.seg + 1) + "/" + (S.last.scr + 1) + '">המשך ללמוד' + C.svg("next") + "</a></section>";
    } else {
      h += '<section class="hero stack" style="gap:8px"><h1 style="margin:0">' + esc(CFG.title) + '</h1><p style="margin:0">' + md(CFG.tagline) + '</p><div class="row"><a class="btn primary" href="#/ch/1">להתחיל בפרק 1' + C.svg("next") + "</a>" + (C.chapters[1] && C.chapters[1].diagnostic ? '<a class="btn" href="#/diagnostic">מבחן אבחון קצר</a>' : "") + '</div><p class="muted small" style="margin:0">' + N + " פרקים" + (CFG.hours ? " · כ־" + CFG.hours + " שעות" : "") + (C.synced ? " · ההתקדמות נשמרת בחשבון שלך." : " · ההתקדמות נשמרת בדפדפן הזה.") + "</p></section>";
    }
    var n = Math.max(t.count, 1);
    h += '<section class="stack" style="gap:6px"><div class="segs" role="img" aria-label="' + t.done + " מתוך " + N + " פרקים הושלמו" + '" style="grid-template-columns:repeat(' + N + ',minmax(0,1fr))">';
    for (var i = 1; i <= N; i++) { var ch = C.chapters[i]; var st = ch && C.chapterStatus(ch); h += "<i class=\"" + (st && st.complete ? "d" : last && last.id === i ? "c" : "") + '"></i>'; }
    h += '</div><span class="small muted">' + t.done + " מתוך " + N + " פרקים הושלמו" + (t.count ? " · נותרו " + hours(t.mins) + (Object.keys(C.chapters).length < N ? " בפרקים הזמינים" : "") : "") + "</span></section>";
    var d = C.dueCards();
    h += '<section class="card row" style="flex-wrap:nowrap"><span class="numbox" style="background:var(--accent);color:var(--on-accent);border-color:var(--accent)">' + d.list.length + '</span><span style="flex:1;min-width:0"><strong>חזרה יומית</strong><br><span class="small muted">' + (d.list.length ? d.list.length + " כרטיסיות מחכות · כ־" + Math.max(1, Math.round(d.list.length * 0.3)) + " דק׳" : "אין כרטיסיות להיום") + '</span></span><a class="btn" href="#/review">' + (d.list.length ? "להתחיל" : "פרטים") + "</a></section>";
    var next = C.list().filter(function (ch) { return !C.chapterStatus(ch).complete && (!last || ch.id !== last.id); }).slice(0, 3);
    if (next.length) h += '<section class="stack" style="gap:8px"><div class="row" style="justify-content:space-between"><h2 style="margin:0;font-size:1.1rem">הפרקים הבאים</h2><a class="tap" href="#/chapters">לכל הפרקים</a></div><div class="list">' + next.map(chRow).join("") + "</div></section>";
    h += '<section class="grid">' + (C.caseStudy ? '<a class="card" href="#/case" style="text-decoration:none;color:inherit"><strong>' + C.svg(CFG.caseIcon, ' style="width:20px;height:20px;vertical-align:-4px"') + " " + esc(CFG.caseLabel) + '</strong><br><span class="small muted">' + esc(C.caseStudy.name) + ": " + esc(CFG.caseBlurb) + "</span></a>" : "") + "<a class=\"card\" href=\"#/final\" style=\"text-decoration:none;color:inherit\"><strong>מבחן גמר</strong><br><span class=\"small muted\">" + CFG.finalDraw + " שאלות" + esc(CFG.finalCardNote) + (C.S.final ? " · הציון שלך " + C.S.final.best + "%" : "") + '</span></a><a class="card" href="#/progress" style="text-decoration:none;color:inherit"><strong>התקדמות ורשומת סיום</strong><br><span class="small muted">מעבר בין מכשירים, הדפסת רשומה</span></a></section>';
    h += "</div>";
    main.innerHTML = h;
  });

  C.route("/chapters", function (main) {
    C.shell({ title: "פרקים", nav: "chapters" });
    var h = '<div class="wrap stack"><h1>פרקי הקורס</h1><p class="muted">הסדר מומלץ, לא מחייב. אפשר לדלג לכל פרק.</p>';
    C.parts.forEach(function (p) {
      h += '<h2 style="font-size:1.05rem;margin:12px 0 0">חלק ' + p.id + " · " + p.title + '</h2><div class="list">';
      for (var i = p.from; i <= p.to; i++) { var ch = C.chapters[i]; h += ch ? chRow(ch) : '<div><span class="numbox" style="opacity:.5">' + i + '</span><span class="grow"><span class="t muted">' + esc((C.cfg.chapterTitles || [])[i - 1] || "") + '</span><span class="s">בהכנה</span></span></div>'; }
      h += "</div>";
    });
    h += '<div class="list" style="margin-top:8px"><a href="#/final"><span class="numbox">' + C.svg("flag", ' style="width:20px"') + '</span><span class="grow"><span class="t">מבחן גמר</span><span class="s">' + CFG.finalDraw + " שאלות · ציון עובר " + CFG.finalPass + '%</span></span></a></div></div>';
    main.innerHTML = h;
  });

  C.route("/glossary", function (main, p, q) {
    C.shell({ title: "מילון מונחים", nav: "glossary" });
    var all = C.glossary();
    main.innerHTML = '<div class="wrap stack"><h1>מילון מונחים</h1><label class="sr" for="gq">סינון מונחים</label><input type="search" id="gq" placeholder="סינון מונחים" value="' + esc(q.q || "") + '"><p class="muted small" id="gc"></p><dl id="gl" class="stack" style="margin:0"></dl></div>';
    function draw() {
      var f = C.$("#gq").value.trim();
      var l = all.filter(function (g) { return !f || (g.term + " " + (g.en || "") + " " + g.def).toLowerCase().indexOf(f.toLowerCase()) >= 0; });
      C.$("#gc").textContent = l.length + " מונחים";
      C.$("#gl").innerHTML = l.map(function (g) { return '<div class="card"><dt style="font-weight:800">' + esc(g.term) + (g.en ? ' <span class="muted small" lang="en" dir="ltr">' + esc(g.en) + "</span>" : "") + '</dt><dd style="margin:4px 0 0">' + md(g.def) + ' <a class="small" href="#/ch/' + g.ch + '">פרק ' + g.ch + "</a></dd></div>"; }).join("");
    }
    C.$("#gq").oninput = draw; draw();
  });

  function plain(s) { return String(s || "").replace(/[`*]|\[\[|\]\]/g, ""); }
  C.route("/search", function (main, p, q) {
    C.shell({ title: "חיפוש" });
    main.innerHTML = '<div class="wrap stack"><h1>חיפוש בקורס</h1><label class="sr" for="sq">מה לחפש</label><input type="search" id="sq" placeholder="למשל: SF6, מקצר, בוכהולץ" value="' + esc(q.q || "") + '"><div id="sr" aria-live="polite"></div></div>';
    var idx = [];
    C.list().forEach(function (ch) {
      ch.segments.forEach(function (sg, si) {
        sg.screens.forEach(function (sc, ki) {
          var txt = [sc.title].concat(sc.blocks.map(function (b) { return [b.x, b.title, b.legend, b.result, b.q].concat(b.items || [], b.steps || [], (b.rows || []).map(function (r) { return Array.isArray(r) ? r.join(" ") : [r.task, r.every, r.who].join(" "); })).join(" "); })).join(" ");
          idx.push({ ch: ch, href: "#/ch/" + ch.id + "/s/" + (si + 1) + "/" + (ki + 1), title: plain(sc.title), where: "פרק " + ch.id + " · " + plain(sg.title), txt: plain(txt) });
        });
      });
    });
    C.glossary().forEach(function (g) { idx.push({ href: "#/glossary?q=" + encodeURIComponent(g.term), title: g.term, where: "מילון", txt: plain(g.term + " " + (g.en || "") + " " + g.def), boost: 2 }); });
    function draw() {
      var f = C.$("#sq").value.trim();
      if (f.length < 2) { C.$("#sr").innerHTML = '<p class="muted">מקלידים לפחות שתי אותיות.</p>'; return; }
      var terms = f.toLowerCase().split(/\s+/);
      var res = idx.map(function (e) { var t = (e.title + " " + e.txt).toLowerCase(); var sc = 0; terms.forEach(function (w) { if (t.indexOf(w) >= 0) sc += 1 + (e.title.toLowerCase().indexOf(w) >= 0 ? 2 : 0) + (e.boost || 0); else sc -= 100; }); return { e: e, sc: sc }; }).filter(function (r) { return r.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 30);
      C.$("#sr").innerHTML = '<p class="muted small">' + res.length + " תוצאות</p>" + (res.length ? '<div class="list">' + res.map(function (r) {
        var t = r.e.txt; var k = t.toLowerCase().indexOf(terms[0]); var snip = k >= 0 ? (k > 40 ? "…" : "") + t.slice(Math.max(0, k - 40), k + 80) + "…" : "";
        snip = esc(snip).replace(new RegExp(esc(terms[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), function (m) { return "<mark>" + m + "</mark>"; });
        return '<a href="' + r.e.href + '"><span class="grow"><span class="t">' + esc(r.e.title) + '</span><span class="s">' + esc(r.e.where) + "</span>" + (snip ? '<span class="small">' + snip + "</span>" : "") + "</span></a>";
      }).join("") + "</div>" : "");
    }
    C.$("#sq").oninput = draw; draw(); if (!q.q) C.$("#sq").focus();
  });

  C.route("/progress", function (main) {
    C.shell({ title: "התקדמות" });
    var S = C.S, chs = C.list();
    var h = '<div class="wrap stack"><h1>התקדמות ורשומת סיום</h1><div class="tbl"><table><thead><tr><th scope="col">פרק</th><th scope="col">מקטעים</th><th scope="col">תרגול</th><th scope="col">מבחן</th></tr></thead><tbody>' +
      chs.map(function (ch) { var st = C.chapterStatus(ch); return '<tr><th scope="row" style="font-weight:500"><a class="tap" href="#/ch/' + ch.id + '">' + ch.id + " · " + esc(ch.title) + "</a></th><td>" + st.done + "/" + st.segs + "</td><td>" + st.practice + "/" + st.practiceTotal + "</td><td>" + (st.quizBest != null ? st.quizBest + "%" + (st.passed ? " ✓" : "") : "–") + "</td></tr>"; }).join("") +
      '<tr><th scope="row"><a href="#/final">מבחן גמר</a></th><td></td><td></td><td>' + (S.final ? S.final.best + "%" : "–") + "</td></tr></tbody></table></div>";
    var all = chs.length === N && chs.every(function (ch) { return C.chapterStatus(ch).complete; }) && S.final && S.final.best >= CFG.finalPass;
    h += '<section class="card framed stack"><h2 style="margin:0">רשומת סיום</h2><p style="margin:0">רשומה של לימוד עצמי. היא אינה תעודה רשמית, אינה הסמכה ואינה מעידה על רישיון. ' + (all ? "סיימת את כל הפרקים ועברת את מבחן הגמר." : "הרשומה מלאה אחרי שמסיימים את כל " + N + " הפרקים, עוברים את מבחניהם ואת מבחן הגמר. אפשר להדפיס רשומה חלקית בכל שלב.") + '</p><label for="nm">השם שיופיע ברשומה</label><input type="text" id="nm" value="' + esc(S.name) + '" autocomplete="name"><a class="btn primary" href="#/certificate">להציג ולהדפיס</a></section>';
    h += '<section class="card framed stack"><h2 style="margin:0">' + (C.synced ? "קוד העברה" : "מעבר בין טלפון למחשב") + '</h2><p style="margin:0">' + (C.synced ? "ההתקדמות נשמרת בחשבון שלך ומופיעה בכל מכשיר שמתחברים ממנו. קוד ההעברה הוא גיבוי: כשטוענים אותו, ההתקדמות שבו מתמזגת עם מה ששמור בחשבון." : 'ההתקדמות נשמרת רק בדפדפן הזה. כדי להמשיך במכשיר אחר מעתיקים את קוד ההעברה, ובמכשיר השני מדביקים אותו כאן ולוחצים "לטעון". הקוד מחליף את ההתקדמות שבמכשיר השני.') + '</p><div class="row"><button class="btn" id="cp">להעתיק קוד העברה</button><button class="btn" id="dl">להוריד כקובץ</button></div><label for="imp">קוד העברה ממכשיר אחר</label><textarea id="imp" spellcheck="false"></textarea><div class="row"><button class="btn primary" id="ld">לטעון</button></div></section>';
    h += '<details><summary>איפוס</summary><p>מוחק את כל ההתקדמות ' + (C.synced ? "בחשבון שלך" : "בדפדפן הזה") + '. אי אפשר לבטל.</p><button class="btn" id="rs" style="border-color:var(--bad);color:var(--bad)">למחוק את כל ההתקדמות</button></details></div>';
    main.innerHTML = h;
    C.$("#nm").onchange = function () { S.name = C.$("#nm").value.trim(); C.save(); };
    C.$("#cp").onclick = function () { var code = C.exportCode(); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { C.toast("הקוד הועתק"); }, function () { C.$("#imp").value = code; C.$("#imp").select(); C.toast("הקוד מוצג בתיבה. מעתיקים אותו ידנית."); }); };
    C.$("#dl").onclick = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([C.exportCode()], { type: "text/plain" })); a.download = CFG.key + "-progress.txt"; a.click(); };
    C.$("#ld").onclick = function () { try { C.importCode(C.$("#imp").value); C.toast("ההתקדמות נטענה"); C.render(); } catch (e) { C.toast("הקוד לא תקין"); } };
    C.$("#rs").onclick = function () { if (confirm(C.synced ? "למחוק את כל ההתקדמות מהחשבון?" : "למחוק את כל ההתקדמות בדפדפן הזה?")) { C.reset(); C.toast("ההתקדמות נמחקה"); C.go("#/"); } };
  });

  C.route("/certificate", function (main) {
    C.shell({ back: "#/progress", title: "רשומת סיום" });
    var S = C.S, chs = C.list();
    var passed = chs.filter(function (ch) { return C.chapterStatus(ch).passed; });
    var mins = chs.reduce(function (a, ch) { var st = C.chapterStatus(ch); return a + (st.done === st.segs && st.segs ? ch.minutes : 0); }, 0);
    var d = new Date();
    main.innerHTML = '<div class="wrap stack"><div class="cert stack"><span class="muted">' + esc(CFG.fullTitle) + '</span><h1>רשומת לימוד עצמי</h1><p style="font-size:1.3rem;font-weight:800;margin:0">' + esc(S.name || "שם הלומד/ת") + '</p><p>השלים/ה ' + passed.length + " מתוך " + N + " פרקים, כ־" + Math.round(mins / 60) + " שעות לימוד" + (S.final ? ", וציון " + S.final.best + "% במבחן הגמר" : "") + '.</p><p class="small">' + passed.map(function (ch) { return ch.id + ". " + esc(ch.title) + " (" + C.S.quiz[ch.id].best + "%)"; }).join(" · ") + '</p><p class="small muted">תאריך: ' + d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() + '</p><p class="small muted">רשומה זו מתעדת לימוד עצמי באתר. היא אינה תעודה רשמית, אינה הסמכה מקצועית ואינה רישיון.</p></div><button class="btn primary noprint" onclick="window.print()">להדפיס או לשמור כ־PDF</button></div>';
  });

  /* companion case: content/case.js calls COURSE.setCase({ name, intro?, summary?, kpis: [{label, value}], sections: [{ heading } | { title, chapter?, items: [] } | { title, table: { head: [], rows: [[]] } }] }) */
  C.route("/case", function (main) {
    C.shell({ title: CFG.caseLabel });
    var b = C.caseStudy; if (!b) { main.innerHTML = ""; return; }
    var h = '<div class="wrap stack"><h1>' + esc(b.name) + "</h1><p>" + md(b.intro || CFG.caseIntro) + "</p>";
    if (b.kpis && b.kpis.length) h += '<div class="kpis">' + b.kpis.map(function (k) { return '<div><div class="l">' + esc(k.label) + '</div><div class="v">' + md(String(k.value)) + "</div></div>"; }).join("") + "</div>";
    if (b.summary) h += "<p>" + md(b.summary) + "</p>";
    (b.sections || []).forEach(function (s) {
      if (s.heading) { h += "<h2>" + esc(s.heading) + "</h2>"; return; }
      var body = s.table
        ? '<div class="tbl" role="region" tabindex="0" aria-label="' + esc(String(s.title).replace(/`/g, "")) + '"><table><thead><tr>' + s.table.head.map(function (x) { return '<th scope="col">' + md(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + s.table.rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td>" + md(String(c)) + "</td>" : '<th scope="row" style="font-weight:500">' + md(String(c)) + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"
        : '<ul style="margin:0">' + (s.items || []).map(function (i) { return "<li>" + md(i) + "</li>"; }).join("") + "</ul>";
      if (s.chapter) h += '<section class="card"><h3 style="margin-top:0">' + (C.sysColor[s.chapter] ? '<span class="sw" style="background:' + C.sysColor[s.chapter] + ';margin-inline-end:6px"></span>' : "") + md(s.title) + ' <a class="small tap" href="#/ch/' + s.chapter + '">פרק ' + s.chapter + "</a></h3>" + body + "</section>";
      else h += "<h2>" + md(s.title) + "</h2>" + body;
    });
    main.innerHTML = h + "</div>";
  });

  C.route("/about", function (main) {
    C.shell({ title: "על הקורס" });
    var A = CFG.about || {}, tags = Object.keys(CFG.tags);
    main.innerHTML = '<div class="wrap stack"><h1>על הקורס</h1>' + (A.intro || "") +
      (A.sources || tags.length ? "<h2>על המקורות</h2>" + (A.sources || "") : "") +
      (tags.length ? "<p>" + esc(A.tagsLead || "כל דרישה בקורס מסומנת לפי המקור שלה:") + " " + tags.map(function (k) { return '<span class="t t-' + CFG.tags[k][1] + '" style="font-size:.85rem;padding:0 8px;border-radius:999px;white-space:nowrap">' + esc(CFG.tags[k][0]) + "</span>"; }).join(" · ") + ".</p>" : "") +
      (A.disclaimer || "") +
      '<h2>הצהרת נגישות</h2><p>האתר נבנה לפי הנחיות WCAG 2.1 ברמה AA, שעליהן מבוסס ת״י 5568: ניווט מלא במקלדת, תמיכה בקוראי מסך, ניגודיות צבעים, הגדלת טקסט עד 130% דרך כפתור Aa, מצב כהה, וכיבוד הגדרת "הפחתת תנועה" במכשיר. אף תרגיל אינו דורש גרירה.</p><p>' + (A.contact || "אם נתקלתם בבעיית נגישות, נשמח לשמוע ולתקן.") + "</p>" +
      "<h2>פרטיות</h2>" + (C.host && C.host.privacyHtml || "<p>אין הרשמה ואין מעקב. ההתקדמות נשמרת רק בדפדפן שלכם.</p>") +
      "<h2>שרטוטים ותמונות</h2><p>השרטוטים בשיעורים נבנו עבור הקורס ומופשטים לצורכי הסבר." + (A.figuresNote ? " " + A.figuresNote : "") + "</p>" +
      (C.photos ? "<p>התמונות הן ברישיון חופשי. הן הוקטנו והומרו לפורמט WebP.</p><ul class=\"small\">" + C.photoList().map(function (p) { return "<li>" + esc(p.shows) + " " + C.credit(p) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="muted small">גרסה ' + esc(C.version) + "</p></div>";
  });

  C.boot();
})();
