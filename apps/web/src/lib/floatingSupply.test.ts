import { describe, expect, it } from "vitest";
import { bodyCurrent, firstFaultCurrent, singlePhaseFaultCurrent } from "./floatingSupply";

describe("touching a phase of an unearthed supply", () => {
  it("gives the figures that the article on floating supplies states in its text", () => {
    expect(Math.round(bodyCurrent(0.14))).toBe(30);
    expect(Math.round(bodyCurrent(1))).toBe(158);
    expect(Math.round(firstFaultCurrent(1))).toBe(217);
    expect(Math.round(singlePhaseFaultCurrent(0.1))).toBe(7);
  });
  it("is never more than the fault current, nor than the phase voltage drives through the body", () => {
    for (const c of [0.01, 0.1, 1, 10, 100]) {
      expect(bodyCurrent(c)).toBeLessThan(firstFaultCurrent(c));
      expect(bodyCurrent(c)).toBeLessThan(230);
    }
  });
});
