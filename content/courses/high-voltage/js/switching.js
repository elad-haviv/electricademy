/* course engine · switching practice: a single-line diagram the learner operates step by step.
   The state machine (SW) is pure, so tools/validate.js runs the expert path through the same rules the learner meets. */
(function (root) {
  "use strict";
  var KINDS = { cb: "מפסק", ds: "מנתק", lbs: "מנתק עומס", es: "מקצר הארקה", tx: "שנאי" };

  function make(pr) {
    var pos = {}, locked = {}, racked = {}, seen = {}, flags = {}, proof = {};   // proof[node]: "" | "checked" | "tested" | "proved"
    var tester = false;
    pr.devices.forEach(function (d) { pos[d.id] = d.kind === "tx" ? true : !!d.closed; });
    function reach(starts, skipEs, skipTx) {
      var seen = {}; starts.forEach(function (n) { seen[n] = true; }); var q = starts.slice();
      while (q.length) { var n = q.pop(); pr.devices.forEach(function (d) {
        if (!pos[d.id] || (skipEs && d.kind === "es") || (skipTx && d.kind === "tx")) return;
        var o = d.from === n ? d.to : d.to === n ? d.from : null;
        if (o && !seen[o]) { seen[o] = true; q.push(o); }
      }); }
      return seen;
    }
    function status() {
      var live = reach(pr.nodes.filter(function (n) { return n.source; }).map(function (n) { return n.id; }), true), earth = {};
      pr.devices.forEach(function (d) { if (d.kind === "es" && pos[d.id]) { var s = reach([d.from], true, true); Object.keys(s).forEach(function (k) { earth[k] = true; }); } });
      var out = {}; pr.nodes.forEach(function (n) { out[n.id] = live[n.id] ? "live" : earth[n.id] ? "earthed" : "dead"; });
      return out;
    }
    function scope() {
      var st = status(), s = {
        live: function (n) { return st[n] === "live"; }, earthed: function (n) { return st[n] === "earthed"; },
        proved: function (n) { return proof[n] === "proved"; }, locked: function (d) { return !!locked[d]; }, racked: function (d) { return !!racked[d]; }, done: function (f) { return !!flags[f]; }, tester: tester
      };
      Object.keys(pos).forEach(function (k) { s[k.replace(/\W/g, "_")] = pos[k]; });   // Q-AB is Q_AB in expressions
      return s;
    }
    function test(expr) { var s = scope(), k = Object.keys(s); return !!new Function(k.join(","), "return (" + expr + ");").apply(null, k.map(function (x) { return s[x]; })); }
    function hit(list, id) { return (list || []).filter(function (r) { return r.action === id && test(r.when); })[0]; }
    /* returns { kind, text, why }. "interlock" and "hazard" are stops; "finding" (the tester shows voltage) and "notyet" are not mistakes.
       A hazard rule with `ask` answers the first stop with a question, and gives `why` only on the second. */
    function act(id) {
      var a = pr.actions.filter(function (x) { return x.id === id; })[0], d = a.target && pr.devices.filter(function (x) { return x.id === a.target; })[0], r;
      if (a.op === "open" || a.op === "close") {
        if (pos[a.target] === (a.op === "close")) return { kind: "noop", text: a.target + " כבר " + (pos[a.target] ? "סגור" : "פתוח") + "." };
        if (racked[a.target]) return { kind: "interlock", text: a.target + " שלוף, ולכן אי אפשר להפעיל אותו." };
        if (locked[a.target]) return { kind: "interlock", text: a.target + " נעול. מנעול שננעל לצורך העבודה לא מוסר באמצע הרצף." };
      }
      if ((r = hit(pr.interlocks, id))) return { kind: r.soft ? "notyet" : "interlock", text: r.text };
      if ((r = hit(pr.hazards, id))) { var first = !seen[r.text]; seen[r.text] = true; return { kind: "hazard", text: r.text, why: first && r.ask || r.why, full: r.why }; }
      if (a.op === "open" || a.op === "close") {
        if (a.op === "close" && d.kind === "es" && status()[d.from] === "live") return { kind: "hazard", text: "סגירת מקצר על חלק חי: קצר מלא לאדמה וקשת.", why: "מקצר סוגרים רק אחרי בדיקת היעדר מתח באותה נקודה." };
        pos[a.target] = a.op === "close";
        var stale = d.kind !== "es" && Object.keys(proof).some(function (n) { return proof[n]; });
        if (d.kind !== "es") proof = {};     // the circuit changed: an earlier voltage test no longer counts
        return { kind: "ok", text: (a.ok || KINDS[d.kind] + " " + d.id + (pos[a.target] ? " נסגר." : " נפתח.")) + (stale ? " מצב המתקן השתנה, ולכן בדיקות היעדר המתח בוטלו. צריך לבדוק שוב." : "") };
      }
      if (a.op === "rack") {                 // a withdrawable breaker pulled to its isolated position
        if (racked[a.target]) return { kind: "noop", text: a.target + " כבר שלוף." };
        if (pos[a.target]) return { kind: "interlock", text: "אי אפשר לשלוף מפסק סגור. קודם פותחים אותו." };
        racked[a.target] = true; return { kind: "ok", text: a.ok || a.target + " נשלף למצב מנותק." };
      }
      if (a.op === "lock") { if (locked[a.target]) return { kind: "noop", text: a.target + " כבר נעול." }; locked[a.target] = true; return { kind: "ok", text: a.ok || a.target + " ננעל ושולט." }; }
      if (a.op === "verify") {               // tester on a known live reference
        tester = true; Object.keys(proof).forEach(function (n) { if (proof[n] === "tested") proof[n] = "proved"; });
        return { kind: "ok", text: a.ok || "הבוחן מזהה מתח בנקודת הייחוס: הוא תקין." };
      }
      if (a.op === "test") {
        var st = status()[a.target];
        if (st === "live") { proof[a.target] = ""; return { kind: "finding", text: "הבוחן מצביע על מתח.", why: a.liveWhy || "הנקודה עדיין מוזנת. עוצרים, חוזרים לתרשים ומחפשים את מקור הזינה." }; }
        if (!tester) return { kind: "notyet", text: "הבוחן שותק, אבל לא יודעים אם הוא תקין.", why: "בוחן תקול שותק גם על חלק חי. קודם בודקים אותו על מקור ידוע." };
        if (proof[a.target] !== "proved") proof[a.target] = "tested";
        return { kind: "ok", text: a.ok || "אין הצבעת מתח. ההוכחה תושלם רק אחרי בדיקה חוזרת של הבוחן." };
      }
      if (flags[id]) return { kind: "noop", text: "הפעולה כבר בוצעה." };
      flags[id] = true;
      return { kind: "ok", text: a.ok || a.label };
    }
    return { act: act, status: status, test: test, pos: pos, locked: locked, racked: racked, proof: function () { return proof; }, goal: function () { return pr.goal.map(function (g) { return test(g.expr); }); } };
  }

  /* problems with a practice definition, as strings (used by the validator) */
  function check(pr) {
    var e = [], N = {}, D = {}, A = {};
    ["nodes", "devices", "actions", "interlocks", "hazards", "goal", "expert"].forEach(function (k) { if (!Array.isArray(pr[k])) e.push(k + " must be a list"); });
    if (e.length) return e;
    pr.nodes.forEach(function (n) { N[n.id] = 1; if (!n.label && !n.quiet) e.push("node " + n.id + " needs label"); });
    if (!pr.nodes.some(function (n) { return n.source; })) e.push("no source node");
    pr.devices.forEach(function (d) { D[d.id] = d; if (!KINDS[d.kind]) e.push("device " + d.id + ": kind"); if (!N[d.from] || (d.kind !== "es" && !N[d.to])) e.push("device " + d.id + ": from/to"); if (!d.label) e.push("device " + d.id + ": label"); });
    if (pr.devices.length > 9) e.push("at most 9 devices fit a phone");
    pr.actions.forEach(function (a) { A[a.id] = 1; if (!a.label || !/^(open|close|rack|lock|verify|test|note)$/.test(a.op)) e.push("action " + a.id + ": label/op"); if (/open|close|rack|lock/.test(a.op) && !D[a.target]) e.push("action " + a.id + ": target"); if (a.op === "test" && !N[a.target]) e.push("action " + a.id + ": target node"); });
    pr.interlocks.concat(pr.hazards).forEach(function (r) { if (!A[r.action] || !r.when || !r.text) e.push("rule for " + r.action + " is incomplete"); });
    pr.hazards.forEach(function (r) { if (!r.why) e.push("hazard for " + r.action + " needs why"); });
    if (e.length) return e;
    if (pr.actions.every(function (a) { return pr.expert.some(function (x) { return x.do === a.id; }); })) e.push("every action is on the expert path: add plausible wrong ones");
    var m = make(pr);
    try {
      pr.interlocks.concat(pr.hazards).concat(pr.goal.map(function (g) { return { when: g.expr }; })).forEach(function (r) { m.test(r.when); });
      if (m.goal().every(Boolean)) e.push("the goal is already met at the start");
      pr.expert.forEach(function (s, i) { if (!A[s.do] || !s.why) { e.push("expert step " + (i + 1) + " needs do and why"); return; } var r = m.act(s.do); if (r.kind !== "ok") e.push("expert step " + (i + 1) + " (" + s.do + ") gives " + r.kind + ": " + r.text); });
      m.goal().forEach(function (g, i) { if (!g) e.push("expert path misses goal: " + pr.goal[i].text); });
    } catch (x) { e.push("expression error: " + x.message); }
    return e;
  }
  var SW = { make: make, check: check, KINDS: KINDS };
  if (typeof module !== "undefined" && module.exports) { module.exports = SW; return; }

  /* ---------- the widget ---------- */
  var C = root.COURSE, esc = C.esc, md = C.md;
  var WORD = { live: "תחת מתח", dead: "מנותק, לא מוארק", earthed: "מוארק" }, SHORT = { live: "תחת מתח", dead: "מנותק", earthed: "מוארק" };
  function txt(x, y, s, cls, anchor, size) { return '<text x="' + x + '" y="' + y + '" class="' + cls + '" text-anchor="' + (anchor || "start") + '" font-size="' + (size || 14) + '" dominant-baseline="middle">\u2067' + esc(s).replace(/\d[\d.,]*\s?(?:kVA|kV|V|A)\b/g, "\u2066$&\u2069") + "\u2069</text>"; }
  function state(m, d) { return (m.racked[d.id] ? "שלוף" : m.pos[d.id] ? "סגור" : "פתוח") + (m.locked[d.id] ? " · נעול" : ""); }
  function wire(x1, y1, x2, y2, st, bus) {
    var p = 'x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"';
    if (st === "earthed") return "<line " + p + ' class="sw-e0' + (bus ? " bus" : "") + '"/><line ' + p + ' class="sw-e1' + (bus ? " bus" : "") + '"/><line ' + p + ' class="sw-e2' + (bus ? " bus" : "") + '"/>';
    return "<line " + p + ' class="sw-' + st + (bus ? " bus" : "") + '"/>';
  }
  function symbol(d, closed) {
    var x = d.x, y = d.y, s = "", h = d.horizontal;
    if (d.kind === "tx") return '<circle cx="' + x + '" cy="' + (y - 9) + '" r="15" class="sw-sym"/><circle cx="' + x + '" cy="' + (y + 9) + '" r="15" class="sw-sym nofill"/>';
    if (d.kind === "cb") {
      s = '<rect x="' + (x - 13) + '" y="' + (y - 13) + '" width="26" height="26" class="sw-sym"/>';
      s += h ? (closed ? '<line x1="' + (x - 13) + '" y1="' + y + '" x2="' + (x + 13) + '" y2="' + y + '" class="sw-b"/>' : '<line x1="' + x + '" y1="' + (y - 13) + '" x2="' + x + '" y2="' + (y + 13) + '" class="sw-b"/>')
        : (closed ? '<line x1="' + x + '" y1="' + (y - 13) + '" x2="' + x + '" y2="' + (y + 13) + '" class="sw-b"/>' : '<line x1="' + (x - 13) + '" y1="' + y + '" x2="' + (x + 13) + '" y2="' + y + '" class="sw-b"/>');
      return s;
    }
    var bar = d.kind === "es" ? '<path d="M' + (x + 16) + "," + (y - 11) + "V" + (y + 11) + "M" + (x + 22) + "," + (y - 7) + "V" + (y + 7) + "M" + (x + 28) + "," + (y - 3) + "V" + (y + 3) + '" class="sw-b"/>' : "";
    if (h || d.kind === "es") return '<rect x="' + (x - 18) + '" y="' + (y - 18) + '" width="36" height="36" class="sw-gap"/><circle cx="' + (x - 14) + '" cy="' + y + '" r="3" class="sw-dot"/><line x1="' + (x - 14) + '" y1="' + y + '" x2="' + (closed ? x + 15 : x + 9) + '" y2="' + (closed ? y : y - 17) + '" class="sw-b"/>' + (d.kind === "es" ? bar : '<circle cx="' + (x + 14) + '" cy="' + y + '" r="3" class="sw-dot"/>');
    return '<rect x="' + (x - 18) + '" y="' + (y - 18) + '" width="36" height="36" class="sw-gap"/><circle cx="' + x + '" cy="' + (y + 14) + '" r="3" class="sw-dot"/><line x1="' + x + '" y1="' + (y + 14) + '" x2="' + (closed ? x : x - 17) + '" y2="' + (closed ? y - 15 : y - 9) + '" class="sw-b"/><line x1="' + (x - 7) + '" y1="' + (y - 15) + '" x2="' + (x + 7) + '" y2="' + (y - 15) + '" class="sw-b"/>';
  }
  function diagram(pr, m, sel) {
    var st = m.status(), N = {}, b = ""; pr.nodes.forEach(function (n) { N[n.id] = n; });
    pr.devices.forEach(function (d) {
      var a = N[d.from], z = d.kind === "es" ? null : N[d.to];
      if (d.horizontal || d.kind === "es") {
        var ax = a.w ? Math.max(a.x, Math.min(a.x + a.w, d.x)) : a.x; b += wire(ax, d.y, d.x - 14, d.y, st[a.id]);
        if (z) b += wire(d.x + 14, d.y, z.x, d.y, st[z.id]);
      } else { var g = d.kind === "tx" ? 23 : 14; b += wire(d.x, a.y, d.x, d.y - g, st[a.id]); b += wire(d.x, d.y + g, d.x, z.y, st[z.id]); }
    });
    pr.nodes.forEach(function (n) {
      if (n.w) b += wire(n.x, n.y, n.x + n.w, n.y, st[n.id], true); else b += '<circle cx="' + n.x + '" cy="' + n.y + '" r="4" class="sw-dot"/>';
      if (n.quiet) return;
      var lx = n.lx != null ? n.lx : n.x, ly = n.ly != null ? n.ly : n.y - 14, p = m.proof()[n.id];
      b += txt(lx, ly, n.label, "sw-n", n.anchor || "middle", 13) + txt(lx, ly + 15, (p === "tested" ? "נבדק חלקית" : SHORT[st[n.id]] + (p === "proved" ? " · הוכח" : "")), "sw-w " + st[n.id], n.anchor || "middle", 13.5);
    });
    pr.devices.forEach(function (d) {
      var c = m.pos[d.id], tx = d.kind === "tx", lx = d.lx != null ? d.lx : d.x + 30, ly = d.ly != null ? d.ly : d.y - 7;
      b += "<g" + (tx ? "" : ' data-dev="' + d.id + '" class="sw-hit' + (sel === d.id ? " on" : "") + '"') + ">" + (tx ? "" : '<rect x="' + (d.x - 24) + '" y="' + (d.y - 24) + '" width="' + (d.kind === "es" ? 58 : 48) + '" height="48" rx="6" class="sw-t"/>') + symbol(d, c) +
        txt(lx, ly, d.id, "sw-id", d.anchor || "start", 14) + (tx ? "" : txt(lx, ly + 15, state(m, d), "sw-p", d.anchor || "start", 13.5)) + "</g>";
    });
    return '<svg viewBox="0 0 360 ' + pr.height + '" class="sld" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" direction="ltr">' + b + "</svg>";
  }
  C.widgets.switching = function (rootEl, pr, done) {
    var m, log, sel, bad, over, listOpen = false, logOpen = false, fromList = false;
    function stop(r) { return r.kind === "interlock" || r.kind === "hazard"; }
    function start() { m = make(pr); log = []; bad = 0; sel = null; over = false; draw(); }
    function act(id) {
      var a = pr.actions.filter(function (x) { return x.id === id; })[0], r = m.act(id);
      if (stop(r)) bad++;
      if (r.kind !== "noop") log.push({ label: a.label, r: r });
      if (m.goal().every(Boolean)) over = true;
      C.noFocus = true; draw(r, a.id);
      if (over) { done(); }
    }
    function table() {
      var st = m.status();
      return '<details class="card"><summary>מצב המתקן בטבלה</summary><div class="tbl"><table><thead><tr><th scope="col">רכיב</th><th scope="col">מצב</th></tr></thead><tbody>' +
        pr.devices.filter(function (d) { return d.kind !== "tx"; }).map(function (d) { return '<tr><th scope="row">' + md(KINDS[d.kind] + " `" + d.id + "`: " + d.label) + "</th><td>" + state(m, d) + "</td></tr>"; }).join("") +
        pr.nodes.filter(function (n) { return !n.quiet; }).map(function (n) { return '<tr><th scope="row">' + esc(n.label) + "</th><td>" + WORD[st[n.id]] + ({ tested: ". נבדק, חסרה בדיקה חוזרת של הבוחן", proved: ". היעדר מתח הוכח" }[m.proof()[n.id]] || "") + "</td></tr>"; }).join("") + "</tbody></table></div></details>";
    }
    /* the full list follows the diagram, never the expected order */
    function byDevice() { var ix = function (a) { var i = pr.devices.map(function (d) { return d.id; }).indexOf(a.target); return i < 0 ? 99 : i; }; return pr.actions.map(function (a, i) { return [ix(a), i, a]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }
    function buttons(list, short) { return list.map(function (a) { return '<button class="opt" data-a="' + a.id + '"><span class="x">' + md(short && a.short || a.label) + "</span></button>"; }).join(""); }
    function draw(r, last) {
      var HEAD = { ok: "בוצע", interlock: "החיגור עצר את הפעולה", hazard: "עצירה: הפעולה מסוכנת ולא בוצעה", noop: "אין שינוי", finding: "נמצא מתח: עוצרים ומבררים", notyet: "עוד לא" };
      var isDev = function (a) { return pr.devices.some(function (d) { return d.id === a.target; }); };
      var dock = pr.actions.filter(function (a) { return sel ? a.target === sel : !isDev(a); }), g = m.goal();
      var fb = r ? '<div class="fb ' + (stop(r) || r.kind === "finding" ? "no" : "ok") + '" role="status" tabindex="-1"><div class="v">' + HEAD[r.kind] + "</div><p>" + md(r.text) + (r.why ? " " + md(r.why) : "") + "</p></div>" : "";
      var h = '<div class="swp"><div class="sw-fig">' + diagram(pr, m, sel) +
        '<div class="sw-leg" aria-hidden="true"><span><i class="live"></i>תחת מתח</span><span><i class="dead"></i>מנותק, לא מוארק</span><span><i class="earthed"></i>מוארק</span></div></div><div class="sw-side">';
      if (!over) h += '<section class="sw-dock" aria-label="פעולות"><div class="sw-g">היעד: ' + g.filter(Boolean).length + " מתוך " + g.length + "</div>" + fb + '<div class="sw-dh"><strong>' + (sel ? md("`" + sel + "` · " + pr.devices.filter(function (d) { return d.id === sel; })[0].label) : "הקישו על רכיב בתרשים, או בחרו:") + "</strong>" + (sel ? '<button class="link-btn" id="desel">סגירה</button>' : "") + '</div><div class="sw-acts">' + buttons(dock, true) + "</div></section>";
      h += '<section class="card sw-goal"><h2>היעד</h2><ul>' + pr.goal.map(function (x, i) { return "<li>" + (g[i] ? C.svg("check", ' style="width:18px;flex:none;color:var(--ok)"') : '<span class="o" aria-hidden="true"></span>') + "<span>" + md(x.text) + '<span class="sr">' + (g[i] ? ": הושג" : ": עדיין לא") + "</span></span></li>"; }).join("") + "</ul></section>";
      if (!over) h += '<details class="card" id="aslist"' + (listOpen ? " open" : "") + '><summary>כל הפעולות כרשימה</summary><div class="opts">' + buttons(byDevice()) + "</div></details>";
      h += '<details class="card"' + (logOpen ? " open" : "") + ' id="aslog"><summary>יומן פעולות (' + log.length + ')</summary><ol class="trail">' + log.map(function (l, i) { var ok = !stop(l.r); return "<li>" + C.svg(ok ? "check" : "x", ' style="width:18px;flex:none;color:var(--' + (ok ? "ok" : "bad") + ')"') + "<span>" + (i + 1) + ". " + md(l.label) + (ok ? "" : " (נעצר)") + "</span></li>"; }).join("") + "</ol></details>" + table() + "</div></div>";
      if (over) h = '<section class="fb ok" role="status" tabindex="-1"><div class="v">היעד הושג' + (bad === 0 ? " בלי אף עצירה" : bad === 1 ? ", עם עצירה אחת בדרך" : ", עם " + bad + " עצירות בדרך") + "</div></section>" + (bad ? '<section class="card framed"><h2 style="margin-top:0">איפה נעצרתם, ולמה</h2><ul class="trail">' + log.filter(function (l) { return stop(l.r); }).map(function (l) { return "<li><span><strong>" + md(l.label) + ".</strong> " + md(l.r.text) + (l.r.full || l.r.why ? " " + md(l.r.full || l.r.why) : "") + "</span></li>"; }).join("") + "</ul></section>" : "") + h + '<section class="card framed"><h2 style="margin-top:0">הרצף המומלץ, ולמה</h2><ol class="trail">' + pr.expert.map(function (s, i) { var a = pr.actions.filter(function (x) { return x.id === s.do; })[0]; return "<li><span><strong>" + (i + 1) + ". " + md(a.label) + ".</strong> " + md(s.why) + "</span></li>"; }).join("") + '</ol><button class="btn" id="again">לתרגל שוב</button></section>';
      rootEl.innerHTML = h;
      C.$$("[data-a]", rootEl).forEach(function (b) { b.onclick = function () { fromList = !!b.closest("#aslist"); act(b.dataset.a); }; });
      C.$$("[data-dev]", rootEl).forEach(function (x) { x.onclick = function () { if (over) return; sel = sel === x.dataset.dev ? null : x.dataset.dev; C.noFocus = true; draw(); }; });
      var ls = C.$("#aslist", rootEl); if (ls) ls.ontoggle = function () { listOpen = ls.open; };
      var lg = C.$("#aslog", rootEl); lg.ontoggle = function () { logOpen = lg.open; };
      var ds = C.$("#desel", rootEl); if (ds) ds.onclick = function () { sel = null; C.noFocus = true; draw(); };
      var ag = C.$("#again", rootEl); if (ag) ag.onclick = start;
      if (last) { var f = over ? C.$(".fb", rootEl) : C.$((fromList ? "#aslist " : ".sw-dock ") + '[data-a="' + last + '"]', rootEl); if (f) f.focus({ preventScroll: !over }); }
      reveal(sel || last && pr.actions.filter(function (a) { return a.id === last; })[0].target);
    }
    /* on a phone the dock covers part of the diagram: bring the part that was touched above it */
    function reveal(id) {
      var dock = C.$(".sw-dock", rootEl), g = id && C.$('[data-dev="' + id + '"]', rootEl); if (over || !dock || !g || getComputedStyle(dock).position !== "sticky") return;
      var b = g.getBoundingClientRect(), top = dock.getBoundingClientRect().top;
      if (b.bottom > top - 12) root.scrollBy(0, b.bottom - top + 12); else if (b.top < 74) root.scrollBy(0, b.top - 74);
    }
    start();
  };
})(typeof window !== "undefined" ? window : this);
