#!/usr/bin/env node
// Run before every commit. Reads content/course.js, keeps only chapters that pass validation, regenerates content/manifest.js,
// stamps index.html from the config, bumps the cache-busting version and writes the outline the site uses (apps/web/src/lib/courses/high-voltage.json).
const fs = require("fs"); const path = require("path"); const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { loadConfig, checkConfig } = require("./config");
const root = path.join(__dirname, "..");
const rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
const cfg = loadConfig(path.join(root, "content"));
const cerrs = checkConfig(cfg);
if (cerrs.length) { cerrs.forEach((e) => console.log("CONFIG ERROR: " + e)); process.exit(1); }
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const files = fs.readdirSync(path.join(root, "content")).filter((f) => /^ch\d\d\.js$/.test(f)).sort()
  .filter((f) => { const ok = spawnSync(process.execPath, [path.join(__dirname, "validate.js"), path.join(root, "content", f)]).status === 0; if (!ok) console.log("skipping (not valid yet):", f); return ok; });
if (fs.existsSync(path.join(root, "content/final.js"))) {
  if (spawnSync(process.execPath, [path.join(__dirname, "validate-final.js"), path.join(root, "content/final.js")]).status === 0) files.push("final.js");
  else console.log("skipping (not valid yet): final.js");
}
const assets = ["index.html", "css/app.css", "content/course.js", "js/core.js", "content/case.js", "js/figures.js", "content/figures.js", "js/lesson.js", "js/practice.js", "js/switching.js", "js/quiz.js", "js/cards.js", "js/pages.js"].concat(files.map((f) => "content/" + f));
const h = crypto.createHash("sha1");
assets.forEach((a) => h.update(rd(a).replace(/\?v=[^"]*"/g, '"')));   // the version stamp itself is not part of the hash
h.update(JSON.stringify(files));
const v = h.digest("hex").slice(0, 10);
fs.writeFileSync(path.join(root, "content/manifest.js"), "COURSE.files = " + JSON.stringify(files) + ";\nCOURSE.version = " + JSON.stringify(v) + ";\n");

const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10);
let idx = rd("index.html").replace(/\?v=[^"]*"/g, "?v=" + v + '"')
  .replace(/js\/host\.js\?v=[^"]*/, "js/host.js?v=" + sha(rd("js/host.js")))
  .replace(/<title>[\s\S]*?<\/title>/, "<title>" + attr(cfg.brand + " · " + cfg.title) + "</title>")
  .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + attr(cfg.description) + '">');
if (cfg.themeColor) idx = idx.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + attr(cfg.themeColor) + '">');
fs.writeFileSync(path.join(root, "index.html"), idx);

// The outline behind the landing page and the progress summary of the site.
const chapters = [];
const vm = require("vm");
files.filter((f) => f !== "final.js").forEach((f) => vm.runInNewContext(rd("content/" + f), { COURSE: { chapter: (c) => chapters.push(c) } }));
const sum = (f) => chapters.reduce((n, c) => n + f(c), 0);
fs.writeFileSync(path.join(root, "../../../apps/web/src/lib/courses/high-voltage.json"), JSON.stringify({
  version: v, hours: Math.round(sum((c) => c.minutes) / 60), practices: sum((c) => c.practice.length), questions: sum((c) => c.quiz.length), cards: sum((c) => c.cards.length),
  chapters: chapters.map((c) => ({ id: c.id, title: c.title, minutes: c.minutes, segments: c.segments.length, practices: c.practice.length })),
}, null, 2) + "\n");
// ...and the titles of the track that is made of this course.
spawnSync(process.execPath, [path.join(root, "../../../apps/web/scripts/course-track-outline.mjs"), "high-voltage"], { stdio: "inherit" });
const planned = cfg.chapterCount, have = files.filter((f) => f !== "final.js").length;
console.log("version", v, "·", have + "/" + planned, "chapters" + (files.includes("final.js") ? " + final exam" : ""));
