/* course engine · flashcards with Leitner boxes */
(function () {
  "use strict";
  var C = window.COURSE, md = C.md, esc = C.esc;
  var DAYS = [0, 1, 2, 4, 8, 16];
  var KIND = { term: "מונח", acronym: "ראשי תיבות", number: "מספר שכדאי לזכור", whatdo: "מה היית עושה?", error: "מצאו את הטעות", why: "למה?" };
  function nextOf(r, g) {
    var box = r ? r.box : 0;
    if (g === 0) box = 1; else if (g === 1) box = Math.max(1, box); else box = Math.min(5, Math.max(2, box + 1));
    return { box: box, days: DAYS[box] };
  }
  function dayWord(n) { return n === 1 ? "מחר" : n === 2 ? "בעוד יומיים" : "בעוד " + n + " ימים"; }

  function session(main, list, opts) {
    var i = 0, flipped = false, stats = [0, 0, 0];
    function draw() {
      if (i >= list.length) return end();
      var e = list[i], c = e.c, r = C.S.cards[c.id];
      var h = '<div class="wrap stack"><div class="qhead"><span>' + esc(opts.title) + "</span><span>כרטיסייה " + (i + 1) + " מתוך " + list.length + "</span></div>" + C.segBar(list.length, i);
      h += '<div class="row" style="justify-content:space-between"><span class="kind">' + (KIND[c.kind] || "כרטיסייה") + '</span><span class="eyebrow">' + (C.sysColor[e.ch.id] ? '<span class="sw" style="background:' + C.sysColor[e.ch.id] + '"></span>' : "") + "פרק " + e.ch.id + (r ? " · קופסה " + r.box + " מתוך 5" : " · חדשה") + "</span></div>";
      h += '<article class="fc"><span class="lab">שאלה</span><h1 class="front" style="margin:0">' + md(c.front) + "</h1>";
      if (flipped) h += '<hr><span class="lab">תשובה</span><div id="back" tabindex="-1" style="font-size:1.05rem">' + md(c.back) + "</div>" + (c.src ? '<span class="small muted">מקור: ' + srcLink(e.ch, c.src) + "</span>" : "");
      h += "</article>";
      if (!flipped) h += '<button class="btn primary block" id="flip">להציג את התשובה</button><p class="muted small" style="text-align:center;margin:0">קודם עונים בראש, אחר כך הופכים.</p>';
      else {
        var g = [0, 1, 2].map(function (k) { return nextOf(r, k).days; });
        h += '<p class="small muted" style="margin:0">עד כמה ידעת את התשובה לפני שהפכת?</p><div class="grade"><button data-g="0">לא ידעתי<span>' + dayWord(g[0]) + '</span></button><button data-g="1">בערך<span>' + dayWord(g[1]) + '</span></button><button data-g="2" class="good">ידעתי<span>' + dayWord(g[2]) + "</span></button></div>";
      }
      h += "</div>";
      main.innerHTML = h;
      if (!flipped) C.$("#flip").onclick = function () { flipped = true; C.noFocus = true; draw(); C.$("#back").focus(); };
      else C.$$("[data-g]", main).forEach(function (b) {
        b.onclick = function () {
          var gr = Number(b.dataset.g); var n = nextOf(r, gr);
          if (!r && opts.countNew) { S().newToday.n++; }
          C.S.cards[c.id] = { box: n.box, due: C.dayNum() + n.days, seen: (r ? r.seen : 0) + 1 };
          C.save(); stats[gr]++; i++; flipped = false; draw();
          var f = C.$("#flip"); if (f) f.focus();
        };
      });
    }
    function end() {
      C.renderRail(); C.shell(opts.shell);
      main.innerHTML = '<div class="wrap stack"><h1>' + (list.length ? "סיימת את הסבב" : "אין כרטיסיות לחזרה כרגע") + "</h1>" + (list.length ? '<div class="kpis"><div><div class="l">ידעתי</div><div class="v">' + stats[2] + '</div></div><div><div class="l">בערך</div><div class="v">' + stats[1] + '</div></div><div><div class="l">לא ידעתי</div><div class="v">' + stats[0] + "</div></div></div><p>כרטיסיות שלא ידעת יחזרו מחר. השאר יחזרו כשיגיע מועדן.</p>" : '<p>כרטיסיות של פרק נכנסות לחזרה היומית אחרי שמסיימים את המקטע הראשון שלו.</p>') + '<div class="row"><a class="btn primary" href="#/">לדף הבית</a><a class="btn" href="#/chapters">לפרקים</a></div></div>';
    }
    draw();
  }
  function S() { return C.S; }
  function srcLink(ch, id) { var s = (ch.sources || []).filter(function (x) { return x.id === id; })[0]; return s ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a>" : esc(id); }

  C.route("/review", function (main) {
    var sh = { title: "חזרה יומית", nav: "review" };
    C.shell(sh);
    var d = C.dueCards();
    if (!d.list.length) {
      main.innerHTML = '<div class="wrap stack"><h1>חזרה יומית</h1><p>אין היום כרטיסיות לחזרה.</p><p class="muted">כרטיסיות של פרק נכנסות לכאן אחרי שמסיימים את המקטע הראשון שלו. כל כרטיסייה חוזרת במרווחים שהולכים וגדלים: מחר, בעוד יומיים, ארבעה, שמונה ושישה־עשר ימים.</p><a class="btn primary" href="#/chapters">לפרקים</a></div>';
      return;
    }
    main.innerHTML = '<div class="wrap stack"><h1>חזרה יומית</h1><p>' + d.list.length + " כרטיסיות לחזרה היום, כ־" + Math.max(1, Math.round(d.list.length * 0.3)) + ' דקות. כרטיסיות מכל הפרקים שהתחלת, מעורבבות.</p><button class="btn primary" id="go">להתחיל</button></div>';
    C.$("#go").onclick = function () { session(main, C.shuffle(d.list), { title: "חזרה יומית", countNew: true, shell: sh }); };
  });
  C.route("/cards/:id", function (main, p) {
    var ch = C.getCh(main, p.id); if (!ch) return;
    var sh = { back: "#/ch/" + ch.id, backLabel: "חזרה לדף הפרק", title: "כרטיסיות · " + ch.title, chId: ch.id };
    C.shell(sh);
    var list = (ch.cards || []).map(function (c) { return { c: c, ch: ch }; });
    main.innerHTML = '<div class="wrap stack">' + C.chEyebrow(ch) + "<h1>כרטיסיות הפרק</h1><p>" + list.length + ' כרטיסיות. סבב כאן מעדכן גם את החזרה היומית.</p><button class="btn primary" id="go">לעבור על כל הכרטיסיות</button><details><summary>רשימת הכרטיסיות</summary><ol>' + list.map(function (e) { return "<li>" + md(e.c.front) + "</li>"; }).join("") + "</ol></details></div>";
    C.$("#go").onclick = function () { session(main, list, { title: "כרטיסיות פרק " + ch.id, countNew: false, shell: sh }); };
  });
})();
