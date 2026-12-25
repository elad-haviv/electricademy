#!/usr/bin/env node
/**
 * Brings what the owner changed on the site, and their notes, into .content-pull/ (ignored by git: the repository is
 * public, and a note or a text of a hidden page must not be committed). Read them before changing any content.
 *
 *   CONTENT_PULL_TOKEN=... pnpm content:pull            # from the live site
 *   CONTENT_PULL_URL=http://localhost:3000 ...           # from another one
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = process.env.CONTENT_PULL_URL ?? "https://electricademy.haviv.pro";
const token = process.env.CONTENT_PULL_TOKEN;
if (!token) throw new Error("CONTENT_PULL_TOKEN is not set (its value is in the web app's environment, in Coolify)");

const res = await fetch(new URL("/api/content-export", base), { headers: { authorization: `Bearer ${token}` } });
if (!res.ok) throw new Error(`${base} answered ${res.status}`);
const { edits, notes } = await res.json();

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../.content-pull");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const fields = [];
for (const e of edits) {
  if (!e.key.endsWith("#body")) fields.push(e);
  else writeFileSync(path.join(out, `${e.key.replace(/#body$/, "").replace(/[^a-z0-9-]+/g, "_")}.mdx`), e.value);
}
writeFileSync(path.join(out, "fields.json"), JSON.stringify(fields, null, 2));
writeFileSync(path.join(out, "notes.json"), JSON.stringify(notes, null, 2));
console.log(`${fields.length} fields, ${edits.length - fields.length} texts and ${notes.length} open notes in .content-pull/`);
