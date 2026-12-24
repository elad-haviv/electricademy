#!/usr/bin/env node
// node tools/validate-final.js content/final.js
const fs = require("fs"); const path = require("path"); const vm = require("vm");
const cfg = require("./config").loadConfig(path.dirname(process.argv[2]));
let fin = null; const errs = [];
try { vm.runInNewContext(fs.readFileSync(process.argv[2], "utf8"), { COURSE: { final: (d) => { fin = d; } } }); } catch (e) { errs.push("JavaScript error: " + e.message); }
if (!fin) errs.push("file never calls COURSE.final({...})");
else {
  const fc = fin["case"] || fin.building; if (!fc || !fc.name || !fc.intro) errs.push("case needs name and intro (an unseen case, not the companion case)");
  const q = fin.items || []; if (q.length !== cfg.finalPool) errs.push("exactly " + cfg.finalPool + " items (found " + q.length + ")");
  const ids = new Set(); let hard = 0; const groups = {};
  q.forEach((it, i) => {
    const w = "item " + (it.id || i + 1);
    if (!it.id || ids.has(it.id)) errs.push(w + ": id missing or duplicate"); ids.add(it.id);
    if (!["single", "multi", "order", "match", "numeric"].includes(it.type)) errs.push(w + ": type invalid");
    if (!["recall", "apply", "analyze"].includes(it.level)) errs.push(w + ": level invalid"); else if (it.level !== "recall") hard++;
    if (!(it.chapter >= 1 && it.chapter <= cfg.finalCovers)) errs.push(w + ": chapter 1–" + cfg.finalCovers + " required");
    if (!it.q || !it.explain) errs.push(w + ": needs q and explain");
    if (it.group) groups[it.group] = (groups[it.group] || 0) + 1;
    if ((it.type === "single" || it.type === "multi") && (!Array.isArray(it.options) || it.options.length !== 4)) errs.push(w + ": 4 options");
    if (it.type === "single" && !(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < 4)) errs.push(w + ": answer index");
    if (it.type === "multi" && !(Array.isArray(it.answer) && it.answer.length >= 2)) errs.push(w + ": multi answer");
    if (it.type === "order" && !(Array.isArray(it.items) && it.items.length >= 4)) errs.push(w + ": order items");
    if (it.type === "match" && !(Array.isArray(it.pairs) && it.pairs.length >= 3)) errs.push(w + ": match pairs");
    if (it.type === "numeric") { try { const sc = { Math }; Object.keys(it.vars || {}).forEach((k) => { sc[k] = it.vars[k][0]; }); const v = typeof it.answer === "number" ? it.answer : new Function(...Object.keys(sc), "return (" + it.answer + ");")(...Object.values(sc)); if (!Number.isFinite(v)) errs.push(w + ": numeric not finite"); if (!it.unit) errs.push(w + ": unit"); } catch (e) { errs.push(w + ": " + e.message); } }
  });
  const need = Math.ceil(cfg.finalPool * 0.6); if (hard < need) errs.push("at least " + need + " apply/analyze items (found " + hard + ")");
  if (Object.keys(groups).filter((g) => groups[g] >= 2).length < 2) errs.push("two scenario groups required");
}
errs.forEach((e) => console.log("ERROR: " + e));
console.log(errs.length ? "FAILED" : "OK");
process.exit(errs.length ? 1 : 0);
