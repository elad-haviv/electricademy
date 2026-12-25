import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { getTrack } from "@electricademy/content";
import { describe, expect, it } from "vitest";
import { AGL_IMAGES } from "@/components/airfield/images";

const root = path.join(import.meta.dirname, "../../../..");
const seed = readFileSync(path.join(root, "packages/db/src/seed.ts"), "utf8");
const drawings = new Set(["Circuit", "Layout", "Systems", "Photo"].flatMap((f) => [...readFileSync(path.join(root, `apps/web/src/components/airfield/${f}.tsx`), "utf8").matchAll(/^export function ([A-Z]\w+)/gm)].map((m) => m[1]!)));
const mdx = readFileSync(path.join(root, "apps/web/src/components/Mdx.tsx"), "utf8");

const files = ["airfield-lighting-maintenance", "airport-electrical-design"].flatMap((track) => {
  const dir = path.join(root, "content/lessons", track);
  return readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".mdx")).map((f) => ({ name: `${track}/${f}`, text: readFileSync(path.join(dir, f), "utf8") }));
});

describe("airfield tracks", () => {
  it("have every lesson of the syllabus written", () => {
    const expected = ["airfield-lighting-maintenance", "airport-electrical-design"].flatMap((t) => getTrack(t)!.modules.flatMap((m) => m.lessons.map((l) => `${t}/${m.slug}/${l.slug}.mdx`)));
    expect(files.map((f) => f.name).sort()).toEqual(expected.sort());
  });

  it.each(files)("$name uses only simulators, images and components that exist", ({ text }) => {
    for (const [, slug] of text.matchAll(/<LessonSim slug="([^"]+)"/g)) expect(seed, slug).toContain(`"${slug}"`);
    for (const [, name] of text.matchAll(/<AglPhoto[^>]*\bname="([^"]+)"/g)) {
      expect(AGL_IMAGES, name).toHaveProperty(name!);
      expect(existsSync(path.join(root, `apps/web/public/images/airfield/${name}.webp`)), name).toBe(true);
    }
    for (const [, tag] of text.matchAll(/^\s*<([A-Z][A-Za-z]+)/gm)) expect(drawings.has(tag!) || mdx.includes(tag!), tag).toBe(true);
  });

  it.each(files)("$name keeps the house style", ({ text }) => {
    expect(text).not.toContain("—");
    expect(text).not.toMatch(/(^|[^א-ת])[הבלומ]?חוט(ים|י)?(?![א-ת])/);
  });
});
