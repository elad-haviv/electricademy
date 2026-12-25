import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_PARTY_ITEMS } from "@/lib/consent/registry";
import { CONSENT_STORAGE_KEY, POLICY_VERSION } from "@/lib/consent/state";
import { COURSES } from ".";

const web = path.join(import.meta.dirname, "../../..");
const pub = path.join(web, "public");
/** The course's own localStorage key; the settings are kept under "<key>.settings". */
const STORAGE_KEY: Record<string, string> = { "building-maintenance": "mnt.v1", "high-voltage": "hvolt.v1" };

describe.each(COURSES)("$slug course", (course) => {
  const app = path.join(web, "../../content/courses", course.slug);
  const read = (f: string) => readFileSync(path.join(app, f), "utf8");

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

  it("stamps host.js so a change is not hidden by a cache (run the course's build or sync script)", () => {
    const hash = createHash("sha1").update(read("js/host.js")).digest("hex").slice(0, 10);
    expect(read("index.html")).toContain(`js/host.js?v=${hash}`);
  });

  it("registers its storage keys as functional", () => {
    const base = STORAGE_KEY[course.slug]!;
    // the engine builds the key from the config of the course; the older copy spells it out
    const source = existsSync(path.join(app, "content/course.js")) ? read("content/course.js") : read("js/core.js");
    expect(source).toContain(`"${base.replace(/\.v1$/, "")}`);
    for (const key of [base, `${base}.settings`]) {
      expect(FIRST_PARTY_ITEMS.find((i) => i.name === key)?.category).toBe("functional");
    }
  });

  it("keeps the course app out of public/, where anyone could read it", () => {
    expect(existsSync(path.join(pub, "course-app"))).toBe(false);
    expect(existsSync(path.join(app, "content/ch01.js"))).toBe(true);
  });

  it("saves progress to the account through the API of this course", () => {
    const host = read("js/host.js");
    expect(host).toContain(`"/api/courses/${course.slug}/progress"`);
    expect(host).toContain(`"${course.href}"`);
    // the engine must be a version that knows how to wait for the account copy
    expect(read("js/core.js")).toContain("H.sync");
  });

  it("knows how many segments each chapter has, for the progress summary", () => {
    for (const c of course.chapters) expect(c.segments, `chapter ${c.id}`).toBeGreaterThan(0);
  });

  it("covers every chapter with exactly one part", () => {
    const covered = course.parts.flatMap((p) => course.chapters.filter((c) => c.id >= p.from && c.id <= p.to).map((c) => c.id));
    expect(covered).toEqual(course.chapters.map((c) => c.id));
  });
});
