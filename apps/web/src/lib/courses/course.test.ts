import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_PARTY_ITEMS } from "@/lib/consent/registry";
import { CONSENT_STORAGE_KEY, POLICY_VERSION } from "@/lib/consent/state";
import { MAINTENANCE_COURSE as course } from ".";

const pub = path.join(import.meta.dirname, "../../../public");
const app = path.join(pub, "course-app/building-maintenance");
const read = (f: string) => readFileSync(path.join(app, f), "utf8");

describe("building-maintenance course", () => {
  it("has every file index.html asks for", () => {
    const html = read("index.html");
    const refs = [...html.matchAll(/(?:src|href)="([^"#?]+)/g)].map((m) => m[1]!);
    expect(refs.length).toBeGreaterThan(8);
    for (const r of refs) expect(existsSync(path.join(app, r)), r).toBe(true);
    expect(existsSync(path.join(pub, course.image))).toBe(true);
  });

  it("checks the same consent record and policy version as the site", () => {
    const host = read("js/host.js");
    expect(host).toContain(`var POLICY = "${POLICY_VERSION}"`);
    expect(host).toContain(CONSENT_STORAGE_KEY);
  });

  it("stamps host.js so a change is not hidden by a cache (run the sync script with --stamp)", () => {
    const hash = createHash("sha1").update(read("js/host.js")).digest("hex").slice(0, 10);
    expect(read("index.html")).toContain(`js/host.js?v=${hash}`);
  });

  it("registers its storage keys as functional", () => {
    for (const key of ["mnt.v1", "mnt.v1.settings"]) {
      expect(read("js/core.js")).toContain(`"${key}"`);
      expect(FIRST_PARTY_ITEMS.find((i) => i.name === key)?.category).toBe("functional");
    }
  });

  it("covers every chapter with exactly one part", () => {
    const covered = course.parts.flatMap((p) => course.chapters.filter((c) => c.id >= p.from && c.id <= p.to).map((c) => c.id));
    expect(covered).toEqual(course.chapters.map((c) => c.id));
  });
});
