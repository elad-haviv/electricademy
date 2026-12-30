import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { getTrack } from "@electricademy/content";
import { describe, expect, it } from "vitest";
import { SCENARIOS, SYSTEMS } from "@/components/mep/regime";

const root = path.join(import.meta.dirname, "../../../..");
const dir = path.join(root, "content/lessons/mep-supervision");
const mepDir = path.join(root, "apps/web/src/components/mep");
const drawings = new Set(readdirSync(mepDir).flatMap((f) => [...readFileSync(path.join(mepDir, f), "utf8").matchAll(/^export (?:async )?(?:function|const) ([A-Z]\w+)/gm)].map((m) => m[1]!)));
const mdx = readFileSync(path.join(root, "apps/web/src/components/Mdx.tsx"), "utf8");
const seed = readFileSync(path.join(root, "packages/db/src/seed.ts"), "utf8");
const track = getTrack("mep-supervision")!;
const lessons = track.modules.flatMap((m) => m.lessons.map((l) => ({ name: `${m.slug}/${l.slug}.mdx`, title: l.title })));
const files = readdirSync(dir, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => ({ name: f, text: readFileSync(path.join(dir, f), "utf8") }));

/** Value of a plain arithmetic expression as written in a Calc line, or null when it is not one. */
function value(expression: string): number | null {
  const e = expression.replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/√(\d+(?:\.\d+)?)/g, "($1**0.5)").trim();
  if (!/^[\d\s.+\-*/()]+$/.test(e) || !/\d/.test(e)) return null;
  try {
    return Number(new Function(`return (${e})`)());
  } catch {
    return null;
  }
}

describe("MEP supervision track", () => {
  it("has every lesson of the syllabus written", () => {
    expect(files.map((f) => f.name).sort()).toEqual(lessons.map((l) => l.name).sort());
  });

  it.each(files)("$name uses components, links and titles that exist", ({ name, text }) => {
    const lesson = lessons.find((l) => l.name === name);
    expect(lesson, "a lesson of the catalog").toBeDefined();
    expect(text.split("---")[1]).toContain(lesson!.title);
    for (const [, slug] of text.matchAll(/<LessonSim slug="([^"]+)"/g)) expect(seed, slug).toContain(`"${slug}"`);
    for (const [, tag] of text.matchAll(/^\s*<([A-Z][A-Za-z]+)/gm)) expect(drawings.has(tag!) || mdx.includes(tag!), tag).toBe(true);
    for (const [, href] of text.matchAll(/(?:\]\(|href: ?")(\/tracks\/[^)"#]+)/g)) {
      const [, , t, m, l] = href!.split("/");
      const target = getTrack(t!);
      expect(target, href).toBeDefined();
      if (m) expect(target!.modules.find((x) => x.slug === m), href).toBeDefined();
      if (l) expect(target!.modules.find((x) => x.slug === m)!.lessons.some((x) => x.slug === l), href).toBe(true);
    }
    for (const [, file] of text.matchAll(/\]\((\/files\/[^)]+)\)/g)) expect(existsSync(path.join(root, "apps/web/public", file!)), file).toBe(true);
  });

  it.each(files)("$name keeps the house style", ({ text }) => {
    expect(text).not.toContain("—");
    expect(text).not.toMatch(/(^|[^א-ת])[הבלומ]?חוט(ים|י)?(?![א-ת])/);
    expect(text).toContain("## מקורות");
  });

  it.each(files)("$name has calculations that add up", ({ text }) => {
    for (const [, calc] of text.matchAll(/<Calc>([^<]+)<\/Calc>/g)) {
      const parts = calc!.split(/[=≈]/);
      const left = value(parts[0]!);
      const right = parts.at(-1)!.trim().match(/^-?[\d,]+(?:\.\d+)?/)?.[0].replace(/,/g, "");
      if (parts.length < 2 || left === null || right === undefined) continue;
      const percent = /^-?[\d,.]+\s*%/.test(parts.at(-1)!.trim()) && Math.abs(left) < Math.abs(Number(right)) / 10 ? 100 : 1;
      expect(Math.abs(left * percent - Number(right)), calc).toBeLessThanOrEqual(Math.max(Math.abs(Number(right)) * 0.006, 0.051));
    }
  });
});

describe("the example operating regime", () => {
  it.each(SCENARIOS)("$name has one deviation from the regime", ({ odd, acts }) => {
    expect(SYSTEMS.some((s) => s.key === odd.system)).toBe(true);
    expect(new Set(acts).size).toBe(acts.length);
  });
});
