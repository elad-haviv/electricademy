// Shared by the tools: loads content/course.js (the course config) without a browser.
const fs = require("fs"); const path = require("path"); const vm = require("vm");
const DEFAULTS = { quizPass: 80, quizDraw: 10, finalPass: 70, finalDraw: 40, finalMinutes: 60, finalPool: 60, tags: {}, tagsNeedSource: [], lint: [], parts: [], chapterColor: {}, about: {} };
function loadConfig(contentDir) {
  const file = path.join(contentDir, "course.js");
  let cfg = {};
  if (fs.existsSync(file)) { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx, { filename: file }); cfg = ctx.window.COURSE_CONFIG || {}; }
  Object.keys(DEFAULTS).forEach((k) => { if (cfg[k] === undefined) cfg[k] = DEFAULTS[k]; });
  if (!cfg.chapterCount) cfg.chapterCount = cfg.parts.reduce((m, p) => Math.max(m, p.to), 0);
  if (!cfg.finalCovers) cfg.finalCovers = Math.max(1, cfg.chapterCount - 1);
  return cfg;
}
function checkConfig(cfg) {
  const errs = [];
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(cfg.key || "")) errs.push("key: lowercase Latin letters, digits or hyphens, starting with a letter");
  if (cfg.key === "mycourse") errs.push("key is still the template value 'mycourse'");
  ["brand", "title", "tagline", "description", "site"].forEach((k) => { if (!cfg[k] || typeof cfg[k] !== "string") errs.push(k + " is missing"); });
  if (!cfg.parts.length) errs.push("parts is empty");
  let next = 1;
  cfg.parts.forEach((p) => { if (!p.id || !p.title) errs.push("part needs id and title"); if (p.from !== next || p.to < p.from) errs.push("parts must cover chapters 1..N in order with no gaps (problem at part " + p.id + ")"); next = p.to + 1; });
  Object.keys(cfg.tags).forEach((k) => { const t = cfg.tags[k]; if (!Array.isArray(t) || !t[0] || !["bad", "info", "neutral", "ok"].includes(t[1])) errs.push("tags." + k + " must be [label, tone] with tone bad|info|neutral|ok"); });
  cfg.tagsNeedSource.forEach((k) => { if (!cfg.tags[k]) errs.push("tagsNeedSource names unknown tag " + k); });
  (cfg.lint || []).forEach((r, i) => { try { new RegExp(r.pattern); } catch (e) { errs.push("lint[" + i + "].pattern is not a valid regular expression"); } if (!r.message) errs.push("lint[" + i + "] needs a message"); });
  if (cfg.finalDraw > cfg.finalPool) errs.push("finalDraw is larger than finalPool");
  return errs;
}
module.exports = { loadConfig, checkConfig };
