#!/usr/bin/env node
/**
 * Writes packages/content/src/courses/<course>.json: the titles behind a track that is made of a course app
 * (packages/content/src/courseTracks.ts). Reads the course's own files, so titles are never typed twice.
 *
 *   node scripts/course-track-outline.mjs                 # every course
 *   node scripts/course-track-outline.mjs high-voltage
 *
 * The build of the high-voltage course and sync-maintenance-course.mjs run it; so should any later way of changing a course.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repo = path.join(import.meta.dirname, "../../..");
const COURSES = ["building-maintenance", "high-voltage"];
/** The course's light markup, without its marks: titles in the catalog are plain text. */
const plain = (s) => s.replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");

for (const slug of process.argv.length > 2 ? process.argv.slice(2) : COURSES) {
  const dir = path.join(repo, "content/courses", slug, "content");
  const read = (f) => readFileSync(path.join(dir, f), "utf8");
  const chapters = [];
  const COURSE = { chapter: (c) => chapters.push(c), final() {} };
  vm.runInNewContext(read("manifest.js"), { COURSE });
  for (const f of COURSE.files) vm.runInNewContext(read(f), { COURSE });
  chapters.sort((a, b) => a.id - b.id);
  const outline = {
    version: COURSE.version,
    chapters: chapters.map((c) => ({
      id: c.id,
      title: plain(c.title),
      minutes: c.minutes,
      objectives: c.objectives.map(plain),
      artifact: plain(c.caseArtifact ?? ""),
      questions: c.quiz.length,
      cards: c.cards.length,
      segments: c.segments.map((s) => ({ title: plain(s.title), minutes: s.minutes ?? 6, covers: s.screens.map((x) => plain(x.title)) })),
      practices: c.practice.map((p) => ({ title: plain(p.title), type: p.type, minutes: p.minutes ?? 8 })),
    })),
  };
  writeFileSync(path.join(repo, "packages/content/src/courses", `${slug}.json`), JSON.stringify(outline, null, 1) + "\n");
  console.log(slug, outline.version, chapters.length, "chapters");
}
