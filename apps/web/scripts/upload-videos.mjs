#!/usr/bin/env node
/**
 * Puts lesson videos on the site. The folder holds <module>/<lesson>.mp4, .jpg, .vtt and .json, and optionally
 * <module>/_unit.mp4 (the whole unit in one file). Files that are on the site already, by size and time, are skipped.
 *
 *   VIDEO_UPLOAD_TOKEN=... node scripts/upload-videos.mjs <track> <folder> [module ...]
 *   VIDEO_UPLOAD_URL=http://localhost:3000 ...           # to another site
 *
 * The .json goes last: a lesson has a video from the moment it is there.
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const base = process.env.VIDEO_UPLOAD_URL ?? "https://electricademy.haviv.pro";
const token = process.env.VIDEO_UPLOAD_TOKEN;
const [track, folder, ...only] = process.argv.slice(2);
if (!token || !track || !folder) throw new Error("Needs VIDEO_UPLOAD_TOKEN, a track and a folder");

const log = path.join(folder, `.uploaded-${new URL(base).host.replace(/[^a-z0-9.-]/gi, "_")}.json`);
const sent = existsSync(log) ? JSON.parse(readFileSync(log, "utf8")) : {};
const ORDER = [".jpg", ".vtt", ".mp4", ".json"];
let failed = 0;
for (const unit of readdirSync(folder).filter((d) => statSync(path.join(folder, d)).isDirectory() && (!only.length || only.includes(d)))) {
  const files = readdirSync(path.join(folder, unit)).filter((f) => ORDER.includes(path.extname(f)) && !f.startsWith("."));
  files.sort((a, b) => ORDER.indexOf(path.extname(a)) - ORDER.indexOf(path.extname(b)));
  for (const file of files) {
    const from = path.join(folder, unit, file);
    const { size, mtimeMs } = statSync(from);
    const id = `${size}-${Math.round(mtimeMs)}`;
    const key = `${unit}/${file}`;
    if (sent[key] === id) continue;
    let answer;
    for (let attempt = 0; attempt < 4 && !answer?.ok; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      answer = await fetch(new URL(`/videos/${track}/${key}`, base), {
        method: "PUT",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream", "x-file-size": String(size) },
        body: readFileSync(from),
      }).catch((e) => ({ ok: false, status: e.cause?.code ?? e.message }));
    }
    if (answer.ok) {
      sent[key] = id;
      writeFileSync(log, JSON.stringify(sent));
      if (file.endsWith(".mp4")) console.log(`✓ ${key} ${(size / 1e6).toFixed(1)}MB`);
    } else {
      failed++;
      console.log(`✗ ${key}: ${answer.status}`);
    }
  }
}
if (failed) process.exitCode = 1;
