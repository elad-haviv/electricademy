/* course engine · practice widgets */
(function () {
  "use strict";
  var C = window.COURSE, md = C.md, esc = C.esc;
  var LABEL = { scenario: "תרחיש תקלה", calc: "נחש, חשב, השווה", sorter: "מיון", picker: "בחירה", matrix: "מטריצת סיכון", faded: "פותרים צעד אחר צעד", board: "לוח עומסים", switching: "הדמיית מיתוג" };
  C.practiceLabel = function (t) { return LABEL[t] || "תרגול"; };

  C.route("/ch/:id/p/:n", function (main, p) {
    var ch = C.getCh(main, p.id); if (!ch) return;
    var i = Math.max(0, Math.min((ch.practice || []).length - 1, Number(p.n) - 1));
    var pr = ch.practice[i];
    if (!pr) return C.go("#/ch/" + ch.id);
    C.shell({ back: "#/ch/" + ch.id, backLabel: "חזרה לדף הפרק", title: "תרגול · " + LABEL[pr.type], docTitle: pr.title, chId: ch.id });
    var nextHref = i + 1 < ch.practice.length ? "#/ch/" + ch.id + "/p/" + (i + 2) : "#/ch/" + ch.id + "/quiz";
    var nextLabel = i + 1 < ch.practice.length ? "לתרגול הבא" : "למבחן הפרק";
    main.innerHTML = '<div class="' + (pr.type === "switching" ? "wide" : "wrap") + ' stack">' + C.chEyebrow(ch) + "<h1>" + md(pr.title) + "</h1><p>" + md(pr.intro) + '</p>' + (C.cfg.practiceNote ? '<p class="pnote">' + md(C.cfg.practiceNote) + "</p>" : "") + '<div id="pw" class="stack"></div><div id="pdone"></div></div>';
    var done = function () {
      C.S.practice[ch.id + "-" + i] = Date.now(); C.save();
      C.$("#pdone").innerHTML = '<div class="tomorrow" style="margin-top:8px"><strong>המסקנה.</strong> ' + md(pr.takeaway) + '</div><div class="row" style="margin-top:12px"><a class="btn primary" href="' + nextHref + '">' + nextLabel + C.svg("next") + '</a><a class="btn" href="#/ch/' + ch.id + '">לדף הפרק</a></div>';
    };
    var fn = W[pr.type];
    if (fn) fn(C.$("#pw"), pr, done, ch); else C.$("#pw").textContent = "סוג תרגול לא מוכר.";
  });

  var W = C.widgets = {};   // js/switching.js adds one more

  /* ----- scenario ----- */
  W.scenario = function (root, pr, done) {
    var m, path, node, revealed;
    var defs = pr.meterDefs || C.cfg.meters || [{ id: "downtime", label: "השבתה עד עכשיו", unit: "דק׳" }, { id: "cost", label: "עלות עד עכשיו", fmt: "ils" }, { id: "risk", label: "סיכון", scale: true }];
    function start() { m = Object.assign({}, pr.meters); path = []; node = pr.start; revealed = {}; draw(null); }
    function fmtM() {
      return '<div class="meters" role="group" aria-label="מצב האירוע">' + defs.map(function (d) {
        var v = m[d.id] || 0, out;
        if (d.scale) out = ["", "נמוך מאוד", "נמוך", "בינוני", "גבוה", "גבוה מאוד"][Math.max(1, Math.min(5, Math.round(v)))];
        else if (d.fmt === "ils") out = '<bdi dir="ltr">' + C.ils(v) + "</bdi>";
        else out = "<bdi>" + C.fmtNum(v, 0) + "</bdi>" + (d.unit ? " " + esc(d.unit) : "");
        return '<div><div class="l">' + esc(d.label) + '</div><div class="v">' + out + "</div></div>";
      }).join("") + "</div>";
    }
    function docs() {
      return Object.keys(revealed).map(function (k) { var d = pr.docs[k]; return '<div class="doc"><strong>' + esc(d.title) + "</strong><ul>" + d.lines.map(function (l) { return "<li>" + md(l) + "</li>"; }).join("") + "</ul></div>"; }).join("");
    }
    function draw(fb) {
      var n = pr.nodes[node];
      var dec = path.length;
      var h = fmtM();
      if (fb) h += '<div class="fb ' + (fb.best ? "ok" : "no") + '" role="status"><div class="v">' + (fb.best ? "החלטה טובה" : "יש דרך טובה יותר") + "</div><p style=\"margin:0\">" + md(fb.text) + "</p></div>";
      h += docs();
      if (n.end) {
        h += '<section class="card framed"><h2 style="margin-top:0">סוף האירוע</h2><p>' + md(n.text) + "</p></section>";
        h += '<section class="card framed"><h2 style="margin-top:0">המסלול שלך מול המסלול המומלץ</h2><div class="grid"><div><h3>המסלול שלך</h3><ol class="trail">' + path.map(function (s, i) { return "<li>" + (s.best ? C.svg("check", ' style="width:18px;color:var(--ok);flex:none"') : C.svg("x", ' style="width:18px;color:var(--bad);flex:none"')) + "<span>" + (i + 1) + ". " + md(s.label) + "</span></li>"; }).join("") + '</ol></div><div><h3>המסלול המומלץ</h3><ol class="trail">' + pr.debrief.path.map(function (s, i) { return "<li><span>" + (i + 1) + ". " + md(s) + "</span></li>"; }).join("") + "</ol></div></div>" +
          "<h3>לקחים</h3><ul>" + pr.debrief.lessons.map(function (l) { return "<li>" + md(l) + "</li>"; }).join("") + '</ul><button class="btn" id="again">לשחק שוב</button></section>';
        root.innerHTML = h; C.$("#again", root).onclick = start; done(); return;
      }
      h += '<div class="eyebrow">החלטה ' + (dec + 1) + "</div><p>" + md(n.text) + '</p><div role="group" aria-labelledby="sq"><p id="sq" style="font-weight:700;font-size:1.1rem">' + md(n.question) + '</p><div class="opts">' +
        n.options.map(function (o, i) { return '<button class="opt" data-i="' + i + '"><span class="x">' + md(o.label) + "</span></button>"; }).join("") + "</div></div>";
      h += '<p class="muted small">אין שעון ואין ניקוד. כל החלטה משנה את המדדים שלמעלה. בסוף משווים למסלול המומלץ.</p>';
      root.innerHTML = h;
      C.$$(".opt", root).forEach(function (b) {
        b.onclick = function () {
          var o = n.options[Number(b.dataset.i)];
          var e = o.effect || {};
          defs.forEach(function (d) { m[d.id] = (m[d.id] || 0) + (e[d.id] || 0); });
          if (o.reveal) revealed[o.reveal] = true;
          path.push({ label: o.label, best: !!o.best });
          node = o.next; C.noFocus = true;
          draw({ best: !!o.best, text: o.feedback });
          var f = C.$(".fb", root); if (f) { f.setAttribute("tabindex", "-1"); f.focus(); }
        };
      });
    }
    start();
  };

  /* ----- calc ----- */
  W.calc = function (root, pr, done) {
    var vals = {}; pr.inputs.forEach(function (i) { vals[i.id] = i.value; });
    var guess = null;
    function compute() {
      var s = { Math: Math }; Object.keys(vals).forEach(function (k) { s[k] = vals[k]; });
      Object.keys(pr.vars || {}).forEach(function (k) { s[k] = C.evalExpr(pr.vars[k], s); });
      var out = {}; pr.outputs.forEach(function (o) { s[o.id] = out[o.id] = C.evalExpr(o.expr, s); });
      return s;
    }
    function fmt(v, f) {
      if (f === "ils") return C.ils(Math.round(v / (Math.abs(v) >= 100000 ? 1000 : 1)) * (Math.abs(v) >= 100000 ? 1000 : 1));
      if (f === "pct") return C.fmtNum(v, 1) + "%";
      if (f === "years") return C.fmtNum(v, 1) + " שנים";
      if (f === "hours") return C.fmtNum(v, 0) + " שעות";
      return C.fmtNum(v, 2);
    }
    function drawPredict() {
      root.innerHTML = '<section class="card framed"><p style="font-weight:700">' + md(pr.predict.q) + '</p><div class="opts">' + pr.predict.options.map(function (o, i) { return '<button class="opt" data-g="' + i + '"><span class="k">' + C.LET[i] + '.</span><span class="x">' + md(o) + "</span></button>"; }).join("") + '</div><p class="muted small" style="margin:8px 0 0">קודם מנחשים, אחר כך מחשבים. הניחוש לא נשמר כציון.</p></section>';
      C.$$("[data-g]", root).forEach(function (b) { b.onclick = function () { guess = Number(b.dataset.g); drawCalc(true); }; });
    }
    function drawCalc(first) {
      var s = compute();
      var ans = C.evalExpr(pr.predict.answer, s);
      var bars = pr.outputs.filter(function (o) { return o.bar; });
      var max = Math.max.apply(null, bars.map(function (o) { return Math.abs(s[o.id]); }).concat([1]));
      var minId = bars.length ? bars.reduce(function (a, o) { return s[o.id] < s[a.id] ? o : a; }).id : null;
      var h = '<div class="doc" style="border-style:solid">הניחוש שלך, לפני החישוב: <strong>' + md(pr.predict.options[guess]) + "</strong></div>";
      h += '<section class="card framed" aria-live="polite"><p style="font-weight:800;font-size:1.15rem;margin:0 0 4px">' + (guess === ans ? "הניחוש שלך מתאים לתוצאה בערכים האלה." : "בערכים האלה התוצאה שונה מהניחוש שלך.") + '</p><p class="muted small" style="margin:0 0 10px">התשובה כאן: ' + md(pr.predict.options[ans]) + "</p>";
      pr.outputs.forEach(function (o) {
        h += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:.98rem"><span>' + md(o.label) + '</span><bdi dir="ltr" class="num" style="font-weight:800">' + fmt(s[o.id], o.fmt) + "</bdi></div>";
        if (o.bar) h += '<div class="out-bar' + (o.id === minId ? " hi" : "") + '" style="margin:4px 0 10px"><i style="width:' + (Math.abs(s[o.id]) / max * 100).toFixed(1) + '%"></i></div>';
      });
      h += "</section>";
      h += '<section class="stack">' + pr.inputs.map(function (i) {
        return '<div class="slider"><div class="top-l"><label for="in-' + i.id + '" style="font-weight:700">' + md(i.label) + '</label><output for="in-' + i.id + '" class="num">' + C.qty(C.fmtNum(vals[i.id], 2), i.unit) + '</output></div><div class="ctl"><button class="pm" data-d="-1" data-k="' + i.id + '" aria-label="להקטין: ' + esc(i.label) + '">−</button><input type="range" id="in-' + i.id + '" min="' + i.min + '" max="' + i.max + '" step="' + i.step + '" value="' + vals[i.id] + '"><button class="pm" data-d="1" data-k="' + i.id + '" aria-label="להגדיל: ' + esc(i.label) + '">+</button></div></div>';
      }).join("") + "</section>";
      var notes = (pr.notes || []).filter(function (n) { try { return C.evalExpr(n.when, s); } catch (e) { return false; } });
      if (notes.length) h += notes.map(function (n) { return "<p>" + md(n.text) + "</p>"; }).join("");
      h += '<button class="link-btn" id="reg">לנחש שוב מההתחלה</button>';
      root.innerHTML = h;
      pr.inputs.forEach(function (i) {
        var el = C.$("#in-" + i.id, root);
        el.oninput = function () { vals[i.id] = Number(el.value); C.noFocus = true; drawCalc(); C.$("#in-" + i.id, root).focus(); };
      });
      C.$$(".pm", root).forEach(function (b) {
        b.onclick = function () {
          var i = pr.inputs.filter(function (x) { return x.id === b.dataset.k; })[0];
          var v = Math.round((vals[i.id] + Number(b.dataset.d) * i.step) * 1e6) / 1e6;
          vals[i.id] = Math.max(i.min, Math.min(i.max, v)); drawCalc();
          C.$('.pm[data-k="' + i.id + '"][data-d="' + b.dataset.d + '"]', root).focus();
        };
      });
      C.$("#reg", root).onclick = function () { pr.inputs.forEach(function (i) { vals[i.id] = i.value; }); drawPredict(); };
      if (first) done();
    }
    drawPredict();
  };

  /* ----- sorter ----- */
  W.sorter = function (root, pr, done) {
    var picks = {}; var items = C.shuffle(pr.items.map(function (it, i) { return Object.assign({ i: i }, it); }));
    function draw(checked) {
      var h = '<p class="muted small">לכל פריט בוחרים קטגוריה. אחר כך בודקים.</p><div class="stack">';
      items.forEach(function (it) {
        var pk = picks[it.i]; var ok = checked && pk === it.cat;
        h += '<div class="sort-item"' + (checked ? ' style="border-color:' + (ok ? "var(--ok)" : "var(--bad)") + '"' : "") + '><div>' + md(it.text) + '</div><div class="cats" role="group" aria-label="קטגוריה">' + pr.categories.map(function (c) { return '<button data-it="' + it.i + '" data-c="' + c.id + '" aria-pressed="' + (pk === c.id) + '"' + (checked ? " disabled" : "") + ">" + md(c.label) + "</button>"; }).join("") + "</div>" +
          (checked ? '<div class="small"><strong style="color:' + (ok ? "var(--ok)" : "var(--bad)") + '">' + (ok ? "נכון." : "התשובה: " + esc(pr.categories.filter(function (c) { return c.id === it.cat; })[0].label) + ".") + "</strong> " + md(it.why) + "</div>" : "") + "</div>";
      });
      h += "</div>";
      var n = Object.keys(picks).length;
      if (!checked) h += '<button class="btn primary" id="chk"' + (n < items.length ? " disabled" : "") + ">לבדוק (" + n + " מתוך " + items.length + ")</button>";
      else { var right = items.filter(function (it) { return picks[it.i] === it.cat; }).length; h = '<p class="score" style="font-size:2rem" role="status">' + right + " מתוך " + items.length + "</p>" + h + '<button class="btn" id="again">לנסות שוב</button>'; }
      root.innerHTML = h;
      if (!checked) {
        C.$$("[data-it]", root).forEach(function (b) { b.onclick = function () { picks[b.dataset.it] = b.dataset.c; C.noFocus = true; draw(); var f = C.$('[data-it="' + b.dataset.it + '"][data-c="' + b.dataset.c + '"]', root); if (f) f.focus(); }; });
        C.$("#chk", root).onclick = function () { draw(true); done(); };
      } else C.$("#again", root).onclick = function () { picks = {}; items = C.shuffle(items); draw(); };
    }
    draw();
  };

  /* ----- picker ----- */
  W.picker = function (root, pr, done) {
    var sel = {}; var items = C.shuffle(pr.items.map(function (it, i) { return Object.assign({ i: i }, it); }));
    function draw(checked) {
      var n = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
      var h = '<p style="font-weight:700">בחרו ' + pr.pick + " פריטים. נבחרו " + n + '.</p><div class="opts">';
      items.forEach(function (it) {
        var on = !!sel[it.i]; var cls = "opt";
        if (checked) cls += it.correct ? (on ? " right" : " wrong") : on ? " wrong" : " dim";
        h += '<button class="' + cls + '" data-i="' + it.i + '" aria-pressed="' + on + '"' + (checked ? " disabled" : "") + '><span class="k" aria-hidden="true">' + (on ? "☑" : "☐") + '</span><span class="x">' + md(it.text) + (checked ? '<br><span class="small">' + (it.correct ? "צריך להופיע. " : "לא נדרש. ") + md(it.why) + "</span>" : "") + "</span></button>";
      });
      h += "</div>";
      if (!checked) h += '<button class="btn primary" id="chk"' + (n !== pr.pick ? " disabled" : "") + ">לבדוק</button>";
      else { var right = items.filter(function (it) { return !!sel[it.i] === it.correct; }).length; h = '<p class="score" style="font-size:2rem" role="status">' + right + " מתוך " + items.length + " סומנו נכון</p>" + h + '<button class="btn" id="again">לנסות שוב</button>'; }
      root.innerHTML = h;
      if (!checked) {
        C.$$("[data-i]", root).forEach(function (b) { b.onclick = function () { sel[b.dataset.i] = !sel[b.dataset.i]; C.noFocus = true; draw(); C.$('[data-i="' + b.dataset.i + '"]', root).focus(); }; });
        C.$("#chk", root).onclick = function () { draw(true); done(); };
      } else C.$("#again", root).onclick = function () { sel = {}; draw(); };
    }
    draw();
  };

  /* ----- matrix ----- */
  W.matrix = function (root, pr, done) {
    var place = {}; var cur = 0;
    function cell(p, c) { var r = p * c; return r >= 15 ? "#F4B6B0" : r >= 8 ? "#FFE08A" : "#CFE8D6"; }
    var LB = { item: pr.itemLabel || "נכס", p: pr.pLabel || "סבירות", c: pr.cLabel || "חומרה" };
    function tier(r) { return r >= 15 ? "גבוה" : r >= 8 ? "בינוני" : "נמוך"; }
    function draw(checked) {
      var a = pr.assets[cur];
      var h = "";
      if (!checked) {
        h += '<section class="card framed"><div class="eyebrow">' + esc(LB.item) + " " + (cur + 1) + " מתוך " + pr.assets.length + '</div><p style="font-weight:800;font-size:1.15rem;margin:4px 0">' + md(a.name) + '</p><p class="small muted" style="margin:0">בוחרים משבצת: ' + esc(LB.p) + " (1 עד 5) מול " + esc(LB.c) + ' (1 עד 5).</p></section>';
        h += '<div class="mx" role="grid" aria-label="מטריצת סיכון"><div class="ax"></div>';
        for (var c = 1; c <= 5; c++) h += '<div class="ax">' + esc(LB.c) + " " + c + "</div>";
        for (var p = 5; p >= 1; p--) {
          h += '<div class="ax">' + esc(LB.p) + " " + p + "</div>";
          for (c = 1; c <= 5; c++) {
            var here = Object.keys(place).filter(function (k) { return place[k][0] === p && place[k][1] === c; }).map(function (k) { return Number(k) + 1; });
            h += '<button data-p="' + p + '" data-c="' + c + '" style="background:' + cell(p, c) + ';color:#14181D" aria-label="' + esc(LB.p) + " " + p + ", " + esc(LB.c) + " " + c + ", " + tier(p * c) + '">' + (here.length ? here.join(",") : "") + "</button>";
          }
        }
        h += "</div>";
        h += '<ol class="small" style="margin:0;padding-inline-start:20px">' + pr.assets.map(function (x, i) { return "<li" + (i === cur ? ' style="font-weight:800"' : "") + ">" + md(x.name) + (place[i] ? " · " + place[i][0] + "×" + place[i][1] : "") + "</li>"; }).join("") + "</ol>";
        if (Object.keys(place).length === pr.assets.length) h += '<button class="btn primary" id="chk">להשוות לדירוג המומחה</button>';
      } else {
        h += '<div class="tbl"><table><thead><tr><th scope="col">' + esc(LB.item) + '</th><th scope="col">שלך</th><th scope="col">המומחה</th><th scope="col">למה</th></tr></thead><tbody>' + pr.assets.map(function (x, i) {
          var me = place[i]; var dif = Math.abs(me[0] * me[1] - x.p * x.c);
          return '<tr><th scope="row" style="font-weight:500">' + md(x.name) + "</th><td>" + me[0] + "×" + me[1] + " = " + me[0] * me[1] + " (" + tier(me[0] * me[1]) + ")</td><td><strong>" + x.p + "×" + x.c + " = " + x.p * x.c + " (" + tier(x.p * x.c) + ")</strong>" + (dif >= 6 ? ' <span class="chip" style="background:var(--bad-bg);color:var(--bad)">פער</span>' : "") + "</td><td>" + md(x.why) + "</td></tr>";
        }).join("") + '</tbody></table></div><p class="small muted">הציון הוא ' + esc(LB.p) + " כפול " + esc(LB.c) + '. 15 ומעלה גבוה, 8 עד 14 בינוני, מתחת ל־8 נמוך. הגבולות הם מוסכמה של התרגול.</p><button class="btn" id="again">לדרג מחדש</button>';
      }
      root.innerHTML = h;
      if (!checked) {
        C.$$(".mx button", root).forEach(function (b) { b.onclick = function () { place[cur] = [Number(b.dataset.p), Number(b.dataset.c)]; var nx = pr.assets.findIndex(function (x, i) { return !place[i]; }); cur = nx < 0 ? cur : nx; C.noFocus = true; draw(); var t = C.$("#chk", root) || C.$(".mx button", root); t.focus(); }; });
        var ck = C.$("#chk", root); if (ck) ck.onclick = function () { draw(true); done(); };
      } else C.$("#again", root).onclick = function () { place = {}; cur = 0; draw(); };
    }
    draw();
  };

  /* ----- faded ----- */
  W.faded = function (root, pr, done) {
    var state = pr.steps.map(function () { return { ok: false, hint: 0, val: "" }; });
    function parse(v) { return Number(String(v).replace(/[,\s₪%]/g, "")); }
    function draw() {
      var h = '<ol class="stack" style="padding:0;margin:0;list-style:none">';
      var blocked = false;
      pr.steps.forEach(function (s, i) {
        if (blocked) return;
        var st = state[i];
        h += '<li class="card framed"><div class="eyebrow">שלב ' + (i + 1) + " מתוך " + pr.steps.length + "</div><p style=\"margin:4px 0 8px\">" + md(s.text) + "</p>";
        if (s.given) h += '<div class="tomorrow" style="padding:8px 12px">' + md(s.given) + "</div>";
        else if (s.input) {
          if (st.shown) h += '<div class="tomorrow" style="padding:8px 12px"><strong>הפתרון: ' + C.qty(C.fmtNum(s.input.answer, 2), s.input.unit) + "</strong><br>" + md(s.hints[2]) + "</div>";
          else if (st.ok) h += '<div class="fb ok"><div class="v">נכון: ' + C.qty(C.fmtNum(s.input.answer, 2), s.input.unit) + "</div></div>";
          else {
            h += '<div class="numin"><label class="sr" for="f' + i + '">התשובה לשלב ' + (i + 1) + '</label><input id="f' + i + '" inputmode="decimal" value="' + esc(st.val) + '"><span>' + esc(s.input.unit || "") + '</span><button class="btn primary" data-chk="' + i + '">לבדוק</button></div>';
            if (st.wrong) h += '<p class="small" style="color:var(--bad);font-weight:700;margin:6px 0 0" role="status">עדיין לא. אפשר לבקש רמז.</p>';
            if (st.hint) h += s.hints.slice(0, st.hint).map(function (x, k) { return '<p class="small" style="margin:6px 0 0"><strong>' + ["רמז", "השלב", "הפתרון"][k] + ":</strong> " + md(x) + "</p>"; }).join("");
            if (st.hint < 3) h += '<button class="link-btn" data-hint="' + i + '">' + ["לבקש רמז", "להראות את השלב", "להראות את הפתרון"][st.hint] + "</button>";
            blocked = true;
          }
        }
        h += "</li>";
      });
      h += "</ol>";
      var all = pr.steps.every(function (s, i) { return !s.input || state[i].ok; });
      root.innerHTML = h;
      C.$$("[data-chk]", root).forEach(function (b) {
        var i = Number(b.dataset.chk); var s = pr.steps[i]; var inp = C.$("#f" + i, root);
        inp.onkeydown = function (e) { if (e.key === "Enter") b.click(); };
        b.onclick = function () {
          state[i].val = inp.value; var v = parse(inp.value); var a = s.input.answer; var tol = s.input.tol == null ? 0.02 : s.input.tol;
          var ok = isFinite(v) && inp.value.trim() !== "" && Math.abs(v - a) <= Math.abs(a) * tol + 1e-9;
          state[i].ok = ok; state[i].wrong = !ok; C.noFocus = true; draw();
          var nx = C.$("input", root); if (nx) nx.focus();
        };
      });
      C.$$("[data-hint]", root).forEach(function (b) { b.onclick = function () { var i = Number(b.dataset.hint); state[i].val = C.$("#f" + i, root).value; state[i].hint++; if (state[i].hint >= 3) { state[i].ok = state[i].shown = true; } draw(); }; });
      if (all) done();
    }
    draw();
  };

  /* ----- board ----- */
  W.board = function (root, pr, done) {
    var per = pr.periodLabel || "שבוע";
    var at = {}; var sel = null;
    function load(w) { return pr.tasks.reduce(function (a, t, i) { return a + (at[i] === w ? t.hours : 0); }, 0); }
    function draw(checked) {
      var h = '<p class="muted small">בוחרים משימה ואז ' + per + " מותר עבורה. הקיבולת: " + pr.capacity + " " + esc(pr.unit || "שעות") + " בכל " + per + ". אפשר להחזיר משימה למאגר.</p>";
      h += '<div class="pool" role="group" aria-label="משימות שטרם שובצו">' + pr.tasks.map(function (t, i) { return at[i] ? "" : '<button class="task" data-t="' + i + '" aria-pressed="' + (sel === i) + '">' + md(t.name) + " · " + t.hours + " " + esc(pr.unit || "שעות") + " · " + per + " " + (t.from === t.to ? t.from : t.from + "–" + t.to) + "</button>"; }).join("") + "</div>";
      h += '<div class="board" style="--cols:' + Math.min(pr.weeks, 4) + '">';
      for (var w = 1; w <= pr.weeks; w++) {
        var l = load(w); var ok = sel != null && w >= pr.tasks[sel].from && w <= pr.tasks[sel].to;
        h += '<div class="wk' + (l > pr.capacity ? " over" : "") + '"><div class="hd"><span>' + per + " " + w + '</span><span class="num">' + l + "/" + pr.capacity + "</span></div>" +
          pr.tasks.map(function (t, i) { return at[i] === w ? '<button class="task" data-back="' + i + '" aria-label="להחזיר למאגר: ' + esc(t.name) + '">' + md(t.name) + " · " + t.hours + "</button>" : ""; }).join("") +
          (sel != null ? '<button class="btn" data-w="' + w + '" style="min-height:44px;font-size:.85rem;padding:0 8px"' + (ok ? "" : " disabled") + ">" + (ok ? "לשבץ כאן" : "מחוץ לחלון") + "</button>" : "") + "</div>";
      }
      h += "</div>";
      var placed = Object.keys(at).length; var over = 0; for (w = 1; w <= pr.weeks; w++) if (load(w) > pr.capacity) over++;
      h += '<p role="status" style="font-weight:700">' + placed + " מתוך " + pr.tasks.length + " שובצו" + (over ? ". " + over + " " + (per === "חודש" ? "חודשים" : "שבועות") + " מעל הקיבולת." : ".") + "</p>";
      if (placed === pr.tasks.length && !over) h += '<div class="fb ok"><div class="v">הלוח מאוזן</div><p style="margin:0">כל המשימות שובצו בחלון המותר להן, ואף ' + per + " לא עובר את הקיבולת.</p></div>";
      root.innerHTML = h;
      C.$$("[data-t]", root).forEach(function (b) { b.onclick = function () { sel = Number(b.dataset.t); C.noFocus = true; draw(); var f = C.$("[data-w]:not([disabled])", root); if (f) f.focus(); }; });
      C.$$("[data-w]", root).forEach(function (b) { b.onclick = function () { at[sel] = Number(b.dataset.w); sel = null; C.noFocus = true; draw(); var f = C.$("[data-t]", root); if (f) f.focus(); }; });
      C.$$("[data-back]", root).forEach(function (b) { b.onclick = function () { delete at[b.dataset.back]; C.noFocus = true; draw(); }; });
      if (placed === pr.tasks.length && !over) done();
    }
    draw();
  };
})();
