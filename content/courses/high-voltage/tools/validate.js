#!/usr/bin/env node
// Validates chapter content files: node tools/validate.js content/ch07.js [more files]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadConfig } = require("./config");

let CFG = { tags: {}, tagsNeedSource: [], lint: [] };
let TAGS = [];
const CALLOUTS = ["def", "field", "mistake", "law", "safety", "tip"];
const CARD_KINDS = ["term", "acronym", "number", "whatdo", "error", "why"];
const LEVELS = ["recall", "apply", "analyze"];
const QTYPES = ["single", "multi", "order", "match", "numeric"];
const PTYPES = ["scenario", "calc", "sorter", "picker", "matrix", "faded", "board", "switching"];

function words(s) {
  return String(s || "").replace(/[`*\[\]]/g, " ").split(/\s+/).filter(Boolean).length;
}
function blockText(b) {
  const parts = [b.x, b.title, b.caption, b.legend, b.q, b.explain, b.result];
  (b.items || []).forEach((i) => parts.push(i));
  (b.steps || []).forEach((i) => parts.push(i));
  (b.options || []).forEach((i) => parts.push(i));
  (b.head || []).forEach((i) => parts.push(i));
  (b.rows || []).forEach((r) => (Array.isArray(r) ? r : [r.task, r.every, r.who]).forEach((c) => parts.push(c)));
  return parts.filter(Boolean).join(" ");
}
function allStrings(o, out) {
  if (typeof o === "string") out.push(o);
  else if (Array.isArray(o)) o.forEach((x) => allStrings(x, out));
  else if (o && typeof o === "object") Object.keys(o).forEach((k) => allStrings(o[k], out));
  return out;
}
function evalExpr(expr, scope) {
  const keys = Object.keys(scope);
  // eslint-disable-next-line no-new-func
  return new Function(...keys, "return (" + expr + ");")(...keys.map((k) => scope[k]));
}

function validate(file) {
  const errs = [];
  const warns = [];
  const E = (m) => errs.push(m);
  const W = (m) => warns.push(m);
  let ch = null;
  CFG = loadConfig(path.dirname(file)); TAGS = Object.keys(CFG.tags);
  const src = fs.readFileSync(file, "utf8");
  try {
    vm.runInNewContext(src, { COURSE: { chapter: (d) => { ch = d; } } }, { filename: file });
  } catch (e) {
    return { errs: ["JavaScript error: " + e.message], warns, stats: {} };
  }
  if (!ch) return { errs: ["file never calls COURSE.chapter({...})"], warns, stats: {} };

  const m = /ch(\d\d)\.js$/.exec(file);
  if (m && Number(m[1]) !== ch.id) E("id " + ch.id + " does not match file name");
  if (CFG.chapterCount && !(ch.id >= 1 && ch.id <= CFG.chapterCount)) E("id " + ch.id + " is outside the parts defined in content/course.js (1–" + CFG.chapterCount + ")");
  if (ch.diagnostic) {
    if (!Array.isArray(ch.diagnostic) || ch.diagnostic.length !== 10) E("diagnostic: exactly 10 items");
    else ch.diagnostic.forEach((d, i) => { if (!d.q || !d.explain || !Array.isArray(d.options) || d.options.length !== 4 || !(Number.isInteger(d.answer) && d.answer >= 0 && d.answer < 4) || !(d.chapter >= 1)) E("diagnostic " + (i + 1) + ": needs q, 4 options, answer index, explain, chapter"); });
  }
  ["title", "caseArtifact", "asOf"].forEach((k) => { if (!ch[k] || typeof ch[k] !== "string") E("missing " + k); });
  if (!(ch.minutes >= 40 && ch.minutes <= 110)) E("minutes must be 40–110");
  if (!Array.isArray(ch.objectives) || ch.objectives.length < 3 || ch.objectives.length > 4) E("objectives: 3–4 required");

  // sources and glossary
  const srcIds = new Set();
  if (!Array.isArray(ch.sources) || ch.sources.length < 3) E("sources: at least 3");
  (ch.sources || []).forEach((s) => {
    if (!s.id || !s.title) E("source needs id and title");
    if (!/^https:\/\//.test(s.url || "")) E("source " + s.id + ": url must be https");
    srcIds.add(s.id);
  });
  const terms = new Set();
  if (!Array.isArray(ch.glossary) || ch.glossary.length < 8 || ch.glossary.length > 15) E("glossary: 8–15 terms");
  (ch.glossary || []).forEach((g) => { if (!g.term || !g.def) E("glossary entry needs term and def"); terms.add(g.term); });

  // segments
  const segIds = new Set();
  let screens = 0;
  if (!Array.isArray(ch.segments) || ch.segments.length < 4 || ch.segments.length > 6) E("segments: 4–6 required");
  (ch.segments || []).forEach((sg, si) => {
    const sid = sg.id || "segment " + (si + 1);
    segIds.add(sg.id);
    if (sg.id !== ch.id + "." + (si + 1)) E(sid + ": id should be " + ch.id + "." + (si + 1));
    ["title", "hook", "tomorrow"].forEach((k) => { if (!sg[k]) E(sid + ": missing " + k); });
    if (!(sg.minutes >= 4 && sg.minutes <= 10)) E(sid + ": minutes must be 4–10");
    if (!Array.isArray(sg.summary) || sg.summary.length !== 3) E(sid + ": summary needs exactly 3 bullets");
    if (!Array.isArray(sg.screens) || sg.screens.length < 4 || sg.screens.length > 7) E(sid + ": 4–7 screens required");
    let hasCheck = false;
    let hasField = false;
    (sg.screens || []).forEach((sc, ki) => {
      screens++;
      const where = sid + " screen " + (ki + 1);
      if (!sc.title) E(where + ": missing title");
      if (!Array.isArray(sc.blocks) || !sc.blocks.length) { E(where + ": no blocks"); return; }
      let wc = 0;
      sc.blocks.forEach((b) => {
        wc += words(blockText(b));
        switch (b.t) {
          case "p": if (!b.x) E(where + ": p needs x"); break;
          case "ul": case "ol": if (!Array.isArray(b.items) || b.items.length < 2 || b.items.length > 6) E(where + ": list needs 2–6 items"); break;
          case "table":
            if (!Array.isArray(b.head) || b.head.length > 4) E(where + ": table head max 4 columns");
            if (!Array.isArray(b.rows) || b.rows.length > 7) E(where + ": table max 7 rows");
            (b.rows || []).forEach((r) => { if (!Array.isArray(r) || r.length !== (b.head || []).length) E(where + ": table row width differs from head"); });
            break;
          case "formula": if (!b.f || !b.legend) E(where + ": formula needs f and legend"); break;
          case "callout":
            if (!CALLOUTS.includes(b.kind)) E(where + ": callout kind invalid: " + b.kind);
            if (!b.x) E(where + ": callout needs x");
            if (b.kind === "field") hasField = true;
            break;
          case "example":
            if (!b.title || !Array.isArray(b.steps) || b.steps.length < 2 || !b.result) E(where + ": example needs title, steps (2+), result");
            hasField = true;
            break;
          case "freq":
            if (!Array.isArray(b.rows) || !b.rows.length) E(where + ": freq needs rows");
            (b.rows || []).forEach((r) => {
              if (!r.task || !r.every || !r.who) E(where + ": freq row needs task, every, who");
              if (!TAGS.includes(r.tag)) E(where + ": freq tag invalid: " + r.tag);
              if (CFG.tagsNeedSource.includes(r.tag) && !srcIds.has(r.src)) E(where + ": freq row '" + r.task + "' tagged " + r.tag + " needs src from sources");
            });
            break;
          case "check":
            hasCheck = true;
            if (!b.q || !Array.isArray(b.options) || b.options.length < 3 || b.options.length > 4) E(where + ": check needs q and 3–4 options");
            if (!(Number.isInteger(b.answer) && b.answer >= 0 && b.answer < (b.options || []).length)) E(where + ": check answer index invalid");
            if (!b.explain) E(where + ": check needs explain");
            break;
          default: E(where + ": unknown block type " + b.t);
        }
      });
      if (wc < 35 || wc > 150) E(where + ": " + wc + " words (allowed 35–150)");
      else if (wc < 55 || wc > 115) W(where + ": " + wc + " words (target 60–110)");
    });
    if (!hasCheck) E(sid + ": needs at least one check block");
    if (!hasField) E(sid + ": needs an example or a field callout");
  });

  // glossary links
  allStrings(ch.segments, []).forEach((s) => {
    const re = /\[\[([^\]]+)\]\]/g; let mm;
    while ((mm = re.exec(s))) if (!terms.has(mm[1])) E("glossary link [[" + mm[1] + "]] has no glossary entry");
  });

  // practice
  if (!Array.isArray(ch.practice) || ch.practice.length < 1 || ch.practice.length > 2) E("practice: 1 or 2 required");
  (ch.practice || []).forEach((p, pi) => {
    const where = "practice " + (pi + 1) + " (" + p.type + ")";
    if (!PTYPES.includes(p.type)) { E(where + ": unknown type"); return; }
    ["title", "intro", "takeaway"].forEach((k) => { if (!p[k]) E(where + ": missing " + k); });
    if (!(p.minutes >= 3 && p.minutes <= 20)) E(where + ": minutes 3–20");
    if (p.type === "scenario") {
      const nodes = p.nodes || {};
      if (!nodes[p.start]) E(where + ": start node missing");
      { const ids = (p.meterDefs || CFG.meters || [{ id: "downtime" }, { id: "cost" }, { id: "risk" }]).map((d) => d.id); if (!p.meters || ids.some((k) => typeof p.meters[k] !== "number")) E(where + ": meters need a starting number for " + ids.join(", ")); }
      if (!p.debrief || !Array.isArray(p.debrief.path) || !Array.isArray(p.debrief.lessons)) E(where + ": debrief needs path and lessons");
      let decisions = 0; let ends = 0;
      Object.keys(nodes).forEach((id) => {
        const n = nodes[id];
        if (n.end) { ends++; if (!n.text) E(where + ": end node " + id + " needs text"); return; }
        decisions++;
        if (!n.text || !n.question) E(where + ": node " + id + " needs text and question");
        if (!Array.isArray(n.options) || n.options.length !== 3) E(where + ": node " + id + " needs exactly 3 options");
        let best = 0;
        (n.options || []).forEach((o) => {
          if (!o.label || !o.feedback) E(where + ": node " + id + " option needs label and feedback");
          if (!nodes[o.next]) E(where + ": node " + id + " option points to missing node " + o.next);
          if (o.best) best++;
          if (o.reveal && !(p.docs && p.docs[o.reveal])) E(where + ": reveal '" + o.reveal + "' has no doc");
        });
        if (best !== 1) E(where + ": node " + id + " needs exactly one best option");
      });
      if (decisions < 4 || decisions > 6) E(where + ": 4–6 decision nodes required (found " + decisions + ")");
      if (!ends) E(where + ": needs an end node");
      // reachability and termination
      const seen = new Set(); const stack = [p.start]; let guard = 0;
      while (stack.length && guard++ < 1000) { const id = stack.pop(); if (seen.has(id) || !nodes[id]) continue; seen.add(id); (nodes[id].options || []).forEach((o) => stack.push(o.next)); }
      Object.keys(nodes).forEach((id) => { if (!seen.has(id)) W(where + ": node " + id + " is unreachable"); });
      const depth = (id, d) => { if (d > 12) return Infinity; const n = nodes[id]; if (!n || n.end) return d; return Math.max(...n.options.map((o) => depth(o.next, d + 1))); };
      if (nodes[p.start] && depth(p.start, 0) === Infinity) E(where + ": a path loops or runs longer than 12 steps");
    } else if (p.type === "calc") {
      try {
        const scope = { Math };
        if (!Array.isArray(p.inputs) || p.inputs.length < 1 || p.inputs.length > 3) E(where + ": 1–3 inputs");
        (p.inputs || []).forEach((i) => {
          if (!i.id || !i.label || [i.min, i.max, i.step, i.value].some((v) => typeof v !== "number")) E(where + ": input needs id, label, min, max, step, value");
          scope[i.id] = i.value;
        });
        Object.keys(p.vars || {}).forEach((k) => { scope[k] = evalExpr(p.vars[k], scope); });
        if (!Array.isArray(p.outputs) || p.outputs.length < 1 || p.outputs.length > 4) E(where + ": 1–4 outputs");
        (p.outputs || []).forEach((o) => {
          if (!o.id || !o.label || !["ils", "num", "pct", "years", "hours"].includes(o.fmt)) E(where + ": output needs id, label, fmt");
          const v = evalExpr(o.expr, scope);
          if (!Number.isFinite(v)) E(where + ": output " + o.id + " is not a finite number");
          scope[o.id] = v;
        });
        if (!p.predict || !p.predict.q || !Array.isArray(p.predict.options) || p.predict.options.length < 2) E(where + ": predict needs q and options");
        else {
          const a = evalExpr(p.predict.answer, scope);
          if (!(Number.isInteger(a) && a >= 0 && a < p.predict.options.length)) E(where + ": predict.answer must evaluate to an option index");
        }
        (p.notes || []).forEach((n) => { evalExpr(n.when, scope); if (!n.text) E(where + ": note needs text"); });
        // sweep inputs to make sure nothing breaks at the edges
        (p.inputs || []).forEach((i) => [i.min, i.max].forEach((edge) => {
          const s2 = { Math }; (p.inputs || []).forEach((j) => { s2[j.id] = j.id === i.id ? edge : j.value; });
          Object.keys(p.vars || {}).forEach((k) => { s2[k] = evalExpr(p.vars[k], s2); });
          (p.outputs || []).forEach((o) => { const v = evalExpr(o.expr, s2); if (!Number.isFinite(v)) E(where + ": output " + o.id + " breaks at " + i.id + "=" + edge); s2[o.id] = v; });
        }));
      } catch (e) { E(where + ": expression error: " + e.message); }
    } else if (p.type === "sorter") {
      const cats = new Set((p.categories || []).map((c) => c.id));
      if (cats.size < 2 || cats.size > 4) E(where + ": 2–4 categories");
      if (!Array.isArray(p.items) || p.items.length < 8 || p.items.length > 12) E(where + ": 8–12 items");
      (p.items || []).forEach((i) => { if (!i.text || !i.why || !cats.has(i.cat)) E(where + ": item needs text, why and a valid cat"); });
    } else if (p.type === "picker") {
      if (!Array.isArray(p.items) || p.items.length < 10 || p.items.length > 16) E(where + ": 10–16 items");
      const good = (p.items || []).filter((i) => i.correct === true).length;
      if (p.pick !== good) E(where + ": pick (" + p.pick + ") must equal the number of correct items (" + good + ")");
      (p.items || []).forEach((i) => { if (!i.text || !i.why || typeof i.correct !== "boolean") E(where + ": item needs text, why, correct"); });
    } else if (p.type === "matrix") {
      if (!Array.isArray(p.assets) || p.assets.length < 6 || p.assets.length > 10) E(where + ": 6–10 assets");
      (p.assets || []).forEach((a) => { if (!a.name || !a.why || !(a.p >= 1 && a.p <= 5) || !(a.c >= 1 && a.c <= 5)) E(where + ": asset needs name, why, p 1–5, c 1–5"); });
    } else if (p.type === "faded") {
      if (!Array.isArray(p.steps) || p.steps.length < 5 || p.steps.length > 8) E(where + ": 5–8 steps");
      let inputs = 0;
      (p.steps || []).forEach((s) => {
        if (!s.text) E(where + ": step needs text");
        if (s.input) { inputs++; if (typeof s.input.answer !== "number") E(where + ": input.answer must be a number"); if (!Array.isArray(s.hints) || s.hints.length !== 3) E(where + ": input step needs 3 hints"); }
        else if (!s.given) E(where + ": step needs given or input");
      });
      if (inputs < 3) E(where + ": at least 3 input steps");
    } else if (p.type === "switching") {
      require("../js/switching").check(p).forEach((m) => E(where + ": " + m));
    } else if (p.type === "board") {
      if (!(p.weeks >= 4 && p.weeks <= 12) || !(p.capacity > 0)) E(where + ": weeks 4–12 and capacity required");
      if (!Array.isArray(p.tasks) || p.tasks.length < 8 || p.tasks.length > 12) E(where + ": 8–12 tasks");
      (p.tasks || []).forEach((t) => { if (!t.name || !(t.hours > 0) || !(t.from >= 1) || !(t.to <= p.weeks) || t.from > t.to) E(where + ": task needs name, hours, from<=to within weeks"); });
      const total = (p.tasks || []).reduce((a, t) => a + t.hours, 0);
      if (total > p.weeks * p.capacity) E(where + ": total hours exceed total capacity");
      const L = Array(p.weeks + 1).fill(0); const ord = (p.tasks || []).map((t, k) => k).sort((a, b) => p.tasks[b].hours - p.tasks[a].hours); let found = false; let tries = 0;
      (function rec(k) { if (found || tries++ > 200000) return; if (k === ord.length) { found = true; return; } const t = p.tasks[ord[k]]; for (let w = t.from; w <= t.to; w++) if (L[w] + t.hours <= p.capacity) { L[w] += t.hours; rec(k + 1); L[w] -= t.hours; } })(0);
      if (!found) E(where + ": no placement keeps every period within capacity");
    }
  });

  // quiz
  const q = ch.quiz || [];
  if (q.length !== 20) E("quiz: exactly 20 items (found " + q.length + ")");
  const ids = new Set(); const count = {}; const lv = {}; const groups = {};
  q.forEach((it, i) => {
    const where = "quiz " + (it.id || i + 1);
    if (!it.id || ids.has(it.id)) E(where + ": id missing or duplicate"); ids.add(it.id);
    if (!QTYPES.includes(it.type)) { E(where + ": type invalid"); return; }
    if (!LEVELS.includes(it.level)) E(where + ": level invalid");
    if (!segIds.has(it.seg)) E(where + ": seg must be one of this chapter's segment ids");
    if (!it.q || !it.explain) E(where + ": needs q and explain");
    count[it.type] = (count[it.type] || 0) + 1; lv[it.level] = (lv[it.level] || 0) + 1;
    if (it.group) { groups[it.group] = (groups[it.group] || 0) + 1; if (!it.stem) E(where + ": grouped item needs stem"); }
    if (it.type === "single" || it.type === "multi") {
      if (!Array.isArray(it.options) || it.options.length !== 4) E(where + ": exactly 4 options");
      if ((it.options || []).some((o) => /כל התשובות|אף תשובה|אף אחת מה/.test(o))) E(where + ": no all/none options");
      const lens = (it.options || []).map((o) => String(o).length);
      if (lens.length && Math.max(...lens) > 3.2 * Math.max(8, Math.min(...lens))) W(where + ": options differ a lot in length");
    }
    if (it.type === "single" && !(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < 4)) E(where + ": answer index invalid");
    if (it.type === "multi" && !(Array.isArray(it.answer) && it.answer.length >= 2 && it.answer.length <= 3 && it.answer.every((a) => Number.isInteger(a) && a >= 0 && a < 4))) E(where + ": multi answer must list 2–3 indexes");
    if (it.type === "order" && !(Array.isArray(it.items) && it.items.length >= 4 && it.items.length <= 6)) E(where + ": order needs 4–6 items");
    if (it.type === "match" && !(Array.isArray(it.pairs) && it.pairs.length >= 3 && it.pairs.length <= 5 && it.pairs.every((p) => Array.isArray(p) && p.length === 2))) E(where + ": match needs 3–5 pairs");
    if (it.type === "numeric") {
      try {
        const scope = { Math };
        Object.keys(it.vars || {}).forEach((k) => { const r = it.vars[k]; if (!Array.isArray(r) || r.length !== 3) E(where + ": var " + k + " must be [min, max, step]"); scope[k] = r[0]; if (!new RegExp("\\{\\{" + k + "\\}\\}").test(it.q + (it.stem || ""))) W(where + ": var " + k + " is not used in the question"); });
        const v = typeof it.answer === "number" ? it.answer : evalExpr(it.answer, scope);
        if (!Number.isFinite(v)) E(where + ": numeric answer is not finite");
        Object.keys(it.vars || {}).forEach((k) => { const s2 = Object.assign({}, scope); s2[k] = it.vars[k][1]; const v2 = evalExpr(it.answer, s2); if (!Number.isFinite(v2)) E(where + ": numeric answer breaks at " + k + " max"); });
        if (!it.unit) E(where + ": numeric needs unit");
      } catch (e) { E(where + ": numeric expression error: " + e.message); }
    }
  });
  if ((count.single || 0) < 10) E("quiz: at least 10 single items");
  ["multi", "order", "match", "numeric"].forEach((t) => { if ((count[t] || 0) < 2) E("quiz: at least 2 " + t + " items"); });
  if ((lv.recall || 0) > 7) E("quiz: at most 7 recall items");
  if ((lv.apply || 0) < 8) E("quiz: at least 8 apply items");
  if ((lv.analyze || 0) < 3) E("quiz: at least 3 analyze items");
  if (!Object.keys(groups).some((g) => groups[g] >= 2 && groups[g] <= 3)) E("quiz: needs one scenario group of 2–3 items");

  // cards
  const cards = ch.cards || [];
  if (cards.length !== 20) E("cards: exactly 20 (found " + cards.length + ")");
  const cids = new Set(); let termCards = 0;
  cards.forEach((c, i) => {
    const where = "card " + (c.id || i + 1);
    if (!c.id || cids.has(c.id)) E(where + ": id missing or duplicate"); cids.add(c.id);
    if (!CARD_KINDS.includes(c.kind)) E(where + ": kind invalid");
    if (!c.front || !c.back) E(where + ": needs front and back");
    if (words(c.back) > 40) E(where + ": back is " + words(c.back) + " words (max 35)");
    if (c.kind === "term") termCards++;
    if (c.kind === "number" && c.src && !srcIds.has(c.src)) E(where + ": src not in sources");
  });
  if (termCards > 8) E("cards: at most 8 of kind term");

  // language rules
  const strings = allStrings(ch, []);
  const joined = strings.join("\n");
  (CFG.lint || []).forEach((r) => {
    const hits = (r.except ? joined.split(r.except).join("") : joined).match(new RegExp(r.pattern, "g"));
    if (hits) (r.level === "error" ? E : W)("wording: " + r.message + " (" + hits.length + " found, e.g. '" + hits[0] + "')");
  });
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(joined)) E("emoji found");
  if (/!/.test(joined.replace(/`[^`]*`/g, ""))) W("exclamation mark found");
  strings.forEach((s) => { if ((s.match(/`/g) || []).length % 2) E("unbalanced backticks in: " + s.slice(0, 50)); if ((s.match(/\*\*/g) || []).length % 2) E("unbalanced ** in: " + s.slice(0, 50)); });

  return { errs, warns, stats: { segments: (ch.segments || []).length, screens, quiz: q.length, cards: cards.length, glossary: (ch.glossary || []).length, sources: (ch.sources || []).length, practice: (ch.practice || []).map((p) => p.type).join("+") } };
}

let failed = 0;
process.argv.slice(2).forEach((f) => {
  const r = validate(f);
  console.log("\n" + f + "  " + JSON.stringify(r.stats));
  r.warns.forEach((w) => console.log("  warn: " + w));
  r.errs.forEach((e) => console.log("  ERROR: " + e));
  if (r.errs.length) failed++;
  else console.log("  OK" + (r.warns.length ? " with " + r.warns.length + " warnings" : ""));
});
process.exit(failed ? 1 : 0);
