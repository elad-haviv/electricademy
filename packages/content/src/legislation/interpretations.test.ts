import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contentRoot } from "../files";
import { interpretationRefHref, interpretationsFor, listInterpretations, validateInterpretations } from "./interpretations";

describe("interpretations", () => {
  it("loads valid data", () => {
    expect(listInterpretations().length).toBeGreaterThan(0);
    expect(validateInterpretations()).toEqual([]);
  });
  it("points section references at sections that exist", () => {
    for (const i of listInterpretations())
      for (const r of i.regulations) {
        if (!r.section) continue;
        const src = fs.readFileSync(path.join(contentRoot(), "legislation", `${r.slug}.txt`), "utf8");
        expect(src, `${i.id} → ${r.slug} ${r.section}`).toMatch(new RegExp(`^@ ${r.section}\\.`, "m"));
      }
  });
  it("finds interpretations by regulation and builds anchors", () => {
    expect(interpretationsFor("switchboards").map((i) => i.id)).toContain("03-02-18");
    expect(interpretationRefHref({ slug: "switchboards", section: "27" })).toBe("/law/switchboards#s-27");
  });
  it("flags bad entries", () => {
    const [good] = listInterpretations();
    expect(validateInterpretations([good!, { ...good!, regulations: [{ slug: "nope" }] }])).toEqual([
      `${good!.id}: duplicate id`,
      `${good!.id}: unknown regulation nope`,
    ]);
  });
});
