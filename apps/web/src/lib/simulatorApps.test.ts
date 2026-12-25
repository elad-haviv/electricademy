import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_PARTY_ITEMS } from "./consent/registry";
import { CONSENT_STORAGE_KEY, POLICY_VERSION } from "./consent/state";

const root = path.join(import.meta.dirname, "../../../..");
const app = path.join(root, "content/simulators/agl");
const read = (f: string) => readFileSync(path.join(app, f), "utf8");
const pages = readdirSync(app).filter((f) => f.endsWith(".html"));
const seed = readFileSync(path.join(root, "packages/db/src/seed.ts"), "utf8");

describe("airfield-lighting simulators", () => {
  it("has a page for every registered simulator, and the other way round", () => {
    const slugs = [...seed.matchAll(/^ {2}\["(agl-[a-z0-9-]+)",/gm)].map((m) => m[1]!);
    expect(slugs.length).toBe(15);
    expect(pages.map((p) => p.replace(".html", "")).sort()).toEqual([...slugs].sort());
  });

  it.each(pages)("%s asks only for files that exist here, with their current version", (page) => {
    const refs = [...read(page).matchAll(/<(?:script|link)[^>]*(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
    expect(refs.length).toBeGreaterThan(8);
    for (const ref of refs) {
      const [file, v] = ref.split("?v=") as [string, string];
      expect(existsSync(path.join(app, file)), ref).toBe(true);
      expect(createHash("sha1").update(read(file)).digest("hex").startsWith(v), `${ref}: run sync-agl-simulators.mjs`).toBe(true);
    }
  });

  it("follows the site's consent record", () => {
    const host = read("host.js");
    expect(host).toContain(`var POLICY = "${POLICY_VERSION}"`);
    expect(host).toContain(CONSENT_STORAGE_KEY);
    expect(FIRST_PARTY_ITEMS.find((i) => i.name === "agl-lang")?.category).toBe("functional");
  });
});
