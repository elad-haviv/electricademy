import { describe, expect, it } from "vitest";
import { groundPickup, groundTrip, phaseTrip, pickups, sampleCurrents, type TripSettings } from "./index";

const base: TripSettings = { In: 1000, ir: 1, tr: 8, isd: 4, tsd: 0.2, i2t: false, ii: 12, ground: { step: 2, tg: 0.2 } };
const t = (s: TripSettings, i: number, e: "min" | "mid" | "max") => phaseTrip(s, i, e)?.t;

describe("long time", () => {
  // Isd at its top step, so the long-time curve is alone at 7.2 Ir.
  const alone = { ...base, isd: 10 };
  it.each([
    [0.5, 12.5, 0.34],
    [1, 25, 0.69],
    [2, 50, 1.38],
    [4, 100, 2.7],
    [8, 200, 5.5],
    [12, 300, 8.3],
    [16, 400, 11],
    [20, 500, 13.8],
    [24, 600, 16.6],
  ])("matches the published times for tr = %s s", (tr, at15, at72) => {
    const s = { ...alone, tr };
    expect(t(s, 6000, "max")).toBeCloseTo(tr, 6);
    expect(t(s, 1500, "max")! / at15).toBeCloseTo(1, 1);
    expect(Math.abs(t(s, 1500, "max")! / at15 - 1)).toBeLessThan(0.02);
    expect(Math.abs(t(s, 7200, "max")! / at72 - 1)).toBeLessThan(0.03);
    expect(t(s, 6000, "min")).toBeCloseTo(0.8 * tr, 6);
  });

  it("does not trip below 1.05 Ir and must trip above 1.20 Ir", () => {
    expect(phaseTrip(base, 1040, "min")).toBeNull();
    expect(phaseTrip(base, 1100, "min")?.fn).toBe("L");
    expect(phaseTrip(base, 1190, "max")).toBeNull();
    expect(phaseTrip(base, 1210, "max")?.fn).toBe("L");
  });
});

describe("short time and instantaneous", () => {
  it("moves Isd together with Ir, and leaves Ii in place", () => {
    const low = { ...base, ir: 0.5 };
    expect(pickups(base).S).toBe(4000);
    expect(pickups(low).S).toBe(2000);
    expect(pickups(low).I).toBe(pickups(base).I);
  });

  it("holds the delay with I²t off, and slopes down to it at 10 Ir with I²t on", () => {
    expect(phaseTrip(base, 5000, "max")).toEqual({ fn: "S", t: 0.2 });
    const on = { ...base, i2t: true };
    expect(phaseTrip(on, 5000, "max")!.t).toBeCloseTo(0.8, 6);
    expect(phaseTrip(on, 10000, "max")!.t).toBeCloseTo(0.2, 6);
    expect(phaseTrip(on, 10900, "max")!.t).toBeCloseTo(0.2, 6);
  });

  it("trips within 50 ms above Ii, and stays delayed when Ii is off", () => {
    expect(phaseTrip(base, 14000, "max")).toEqual({ fn: "I", t: 0.05 });
    expect(phaseTrip({ ...base, ii: null }, 14000, "max")?.fn).toBe("S");
  });

  it("never lets the earliest edge be later than the latest", () => {
    for (const i2t of [false, true])
      for (const tsd of [0, 0.1, 0.2, 0.3, 0.4] as const)
        for (const i of sampleCurrents({ ...base, i2t, tsd }, 100, 60000)) {
          const s = { ...base, i2t, tsd };
          const [lo, mid, hi] = [t(s, i, "min") ?? Infinity, t(s, i, "mid") ?? Infinity, t(s, i, "max") ?? Infinity];
          expect(lo).toBeLessThanOrEqual(mid);
          expect(mid).toBeLessThanOrEqual(hi);
        }
  });
});

describe("ground fault", () => {
  it("reads the dial by the breaker's rating", () => {
    expect(groundPickup(400, 0)).toBe(120);
    expect(groundPickup(1000, 0)).toBe(200);
    expect(groundPickup(1000, 8)).toBe(1000);
    expect(groundPickup(2000, 0)).toBe(500);
    expect(groundPickup(2000, 8)).toBe(1200);
  });
  it("has its own delay, and is absent when the unit has no G", () => {
    expect(groundTrip(base, 300, "min")).toBeNull();
    expect(groundTrip(base, 500, "max")).toEqual({ fn: "G", t: 0.2 });
    expect(groundTrip({ ...base, ground: null }, 5000, "max")).toBeNull();
  });
});
