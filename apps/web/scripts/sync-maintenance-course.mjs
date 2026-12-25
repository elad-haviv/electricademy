#!/usr/bin/env node
/**
 * Copies the building-maintenance course (its own repo, elad-haviv/mnt-course) into content/courses/building-maintenance
 * (protected content: served to subscribers only, never from public/) and regenerates
 * src/lib/courses/building-maintenance.json, the outline behind /courses/building-maintenance and the progress summary.
 *
 *   node scripts/sync-maintenance-course.mjs ../../../mnt-course
 *   node scripts/sync-maintenance-course.mjs --stamp        # only re-stamp host.js after editing it
 *
 * It also refreshes the titles of the track made of the course (course-track-outline.mjs).
 * Edit course content in the course repo, never in the copy. js/host.js is the one file that belongs to this site.
 * The service worker and the web-app manifest are left out: here the course is part of the site, not an app of its own.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const web = path.join(import.meta.dirname, "..");
const out = path.join(web, "../../content/courses/building-maintenance");
const host = path.join(out, "js/host.js");
const hostSource = readFileSync(host, "utf8");
const arg = process.argv[2];
if (!arg) throw new Error("usage: sync-maintenance-course.mjs <path to mnt-course> | --stamp");

function stampHost(html) {
  return html.replace(/js\/host\.js\?v=[^"]*/, `js/host.js?v=${createHash("sha1").update(hostSource).digest("hex").slice(0, 10)}`);
}

if (arg === "--stamp") {
  const file = path.join(out, "index.html");
  writeFileSync(file, stampHost(readFileSync(file, "utf8")));
} else {
  const src = path.resolve(arg);
  if (!existsSync(path.join(src, "content/ch01.js"))) throw new Error(`${src} is not the course repo`);
  rmSync(out, { recursive: true });
  mkdirSync(out, { recursive: true });
  for (const dir of ["css", "js", "content", "fonts"]) cpSync(path.join(src, dir), path.join(out, dir), { recursive: true });
  mkdirSync(path.join(out, "icons"));
  cpSync(path.join(src, "icons/icon.svg"), path.join(out, "icons/icon.svg"));
  cpSync(path.join(src, "icons/icon-192.png"), path.join(out, "icons/icon-192.png"));
  writeFileSync(host, hostSource);
  writeFileSync(path.join(out, "index.html"), stampHost(readFileSync(path.join(src, "index.html"), "utf8").replace(/<link rel="manifest"[^>]*>\n/, "")));

  const chapters = [];
  const course = { chapter: (c) => chapters.push(c), final: (f) => (course.exam = f), exam: null };
  const load = (f) => vm.runInNewContext(readFileSync(path.join(src, "content", f), "utf8"), { COURSE: course });
  const manifest = vm.runInNewContext(`${readFileSync(path.join(src, "content/manifest.js"), "utf8")};COURSE`, { COURSE: {} });
  manifest.files.forEach(load);
  chapters.sort((a, b) => a.id - b.id);
  const sum = (f) => chapters.reduce((n, c) => n + f(c), 0);
  const outline = {
    version: manifest.version,
    hours: Math.round(sum((c) => c.minutes) / 60),
    practices: sum((c) => c.practice.length),
    questions: sum((c) => c.quiz.length),
    cards: sum((c) => c.cards.length),
    chapters: chapters.map((c) => ({ id: c.id, title: c.title, minutes: c.minutes, segments: c.segments.length, practices: c.practice.length })),
  };
  writeFileSync(path.join(web, "src/lib/courses/building-maintenance.json"), JSON.stringify(outline, null, 2) + "\n");
  execFileSync(process.execPath, [path.join(import.meta.dirname, "course-track-outline.mjs"), "building-maintenance"], { stdio: "inherit" });
  console.log("synced", outline.version, outline.chapters.length, "chapters,", outline.hours, "hours,", outline.practices, "practices");
}
