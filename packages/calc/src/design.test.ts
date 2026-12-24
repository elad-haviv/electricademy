import { describe, expect, it } from "vitest";
import * as c from "./index";

/** The figures of the example facility in units 2–14 and the extensions; the lessons quote them. */
const near = (v: number, e: number, tol = 0.005) => expect(Math.abs(v - e), `${v} ≠ ${e}`).toBeLessThanOrEqual(Math.max(Math.abs(e) * tol, 1e-9));
const LOADS = c.FOOD_PLANT_LOADS;
const inOf = (id: string) => c.loadRow(LOADS.find((l) => l.id === id)!).unitCurrent;
const TR = { faultLevelMva: 500, ratedKva: 1000, ukPercent: 6, loadLossKw: 9 };
const motors = LOADS.filter((l) => l.kind === "motor").reduce((s, l) => s + inOf(l.id) * l.running, 0) + 4 * inOf("4-01");
const main = c.mainBoardFault({ ...TR, motorCurrent: motors });
const loop = c.loopSource(TR);

describe("unit 2, lighting", () => {
  it("the production hall", () => {
    const hall = { area: 2000, flux: 21000, utilisation: 0.8, maintenance: 0.75 };
    near(c.roomIndex(50, 40, 6.15), 3.61);
    near(c.luminairesNeeded({ ...hall, illuminance: 300 }), 47.6);
    near(c.maintainedIlluminance({ ...hall, count: 48 }), 302);
    near(c.maintainedIlluminance({ ...hall, count: 29 }), 183);
  });
  it("emergency luminaires", () => {
    near(c.pointIlluminance(150, 7, 0), 3.06);
    near(c.emergencySpacing(150, 7, 1), 21.5, 0.01);
  });
});
describe("unit 3, motors", () => {
  it("starting", () => {
    near(c.distortedCurrent(inOf("1-01"), 0.4), 160);
    const z = c.transformerImpedance(1000, 6, 9);
    near(c.voltageDip(7 * inOf("1-02"), z, 0.3), 4.57);
    near(c.voltageDip(3.5 * inOf("1-02"), z, 0.3), 2.29);
    near(c.threePhaseKva(7 * inOf("1-02")), 771);
    near(c.limitedTorque(2.3, 7, 4), 0.75, 0.01);
    near(c.overloadTimeRatio(4), 3.31);
  });
});
describe("unit 6, short circuit", () => {
  it("the main board", () => {
    near(main.correction, 1.0091);
    near(main.transformerKa, 25.31);
    near(main.motorKa, 5.17, 0.01);
    near(main.totalKa, 30.5);
    near(main.peakKa, 68.4);
    near(c.quickFaultKa(1000, 6), 24.06);
  });
  it("two transformers", () => {
    near(c.mainBoardFault({ ...TR, transformers: 2, motorCurrent: 1200 }).totalKa, 54.9);
    const s = c.parallelShare(1800, { kva: 1000, uk: 6 }, { kva: 1000, uk: 4 });
    near(s.b, 1080);
    near(s.maxTotal, 1667);
  });
});
describe("unit 7, lines", () => {
  const l7 = { section: 50, lengthM: 180, protective: 25 };
  const l6 = { section: 50, lengthM: 85, protective: 25 };
  it("the end of the pump house feeder", () => {
    near(c.lineEndMaxKa(main.source, [l7]), 3.7, 0.01);
    near(c.lineEndMin(loop, [l7]).loop * 1000, 245.5);
    near(c.lineEndMin(loop, [l7]).current, 847);
    expect(c.certainTrip(800, 847).certain).toBe(false);
    expect(c.certainTrip(640, 847).certain).toBe(true);
    near(c.lineEndMin(loop, [l7, { section: 10, lengthM: 25, protective: 10 }]).current, 583);
  });
  it("the outdoor path", () => {
    for (const [s, i] of [[2.5, 100], [4, 155], [6, 222], [10, 342]] as const) near(c.lineEndMin(loop, [l6, { section: s, lengthM: 110, protective: s }]).current, i, 0.01);
  });
  it("other feeders", () => {
    near(c.lineEndMaxKa(main.source, [{ section: 150, lengthM: 25, protective: 150, parallel: 2 }]), 26.2);
    near(c.lineEndMin(loop, [{ section: 70, lengthM: 40, protective: 35 }]).current, 4849);
  });
  it("heat withstand", () => {
    near(c.withstandEnergy(2.5, 90), 0.128e6);
    near(c.withstandEnergy(6, 90), 0.736e6);
    near(c.withstandEnergy(10, 70), 1.32e6);
  });
});
describe("unit 8, busbars", () => {
  const bar = { width: 60, thickness: 10, bars: 2 as const, spacing: 100, peakKa: 68.4, shortTimeKa: 36, seconds: 1 };
  it("supports", () => {
    const a = c.busbarCheck({ ...bar, supports: 0.5 });
    near(a.force, 4047);
    near(a.stress, 145, 0.01);
    near(a.frequency, 145, 0.01);
    near(a.minSection, 243);
    expect(c.nearResonance(a.frequency)).toBe(false);
    const b = c.busbarCheck({ ...bar, supports: 0.6 });
    near(b.stress, 209, 0.01);
    expect(c.nearResonance(b.frequency)).toBe(true);
  });
});
describe("units 9–13", () => {
  it("surge", () => {
    near(c.surgeLevel(1.5, 0.5), 2.125);
    near(c.surgeLevel(1.5, 1), 2.75);
  });
  it("capacitors", () => {
    near(c.correctionKvar(591.5, 0.8, 0.95), 249.2);
    near(c.capacitorCurrent(250) * 1.43, 516);
    const r = c.dischargeResistor(25);
    near(r.microfarads, 165.8);
    near(r.ohms, 149200);
    near(c.resonanceOrder(16.1, 250), 8.0);
    near(c.resonanceOrder(16.1, 125), 11.35);
  });
  it("substation", () => {
    near(c.transformerLosses(1.55, 9, 1), 10.55);
    near(c.coolingAirflow(13.8, 5), 8239);
    near(c.coolingAirflow(13.8, 15), 2746);
    near(c.ventilationOpenings(13.8, 2).inlet, 1.76);
    near(c.normalInverseTime(460, 35, 0.25)!, 0.66, 0.01);
    expect(c.normalInverseTime(30, 35, 0.25)).toBeNull();
    for (const [n, t] of [[40, 0.12], [50, 0.25], [63, 0.56]] as const) near(c.teachingFuseTime(460, n), t, 0.05);
  });
  it("analog signal", () => {
    near(c.analogSignal(4, 0, 10).milliamps, 10.4);
    near(c.analogSignal(4, 0, 10).counts, 14377);
  });
});
describe("extensions", () => {
  it("generator", () => {
    const g = c.generatorCheck({ kva: 500, powerFactor: 0.8, loadKw: 293.7, loadKva: 329.5, startKva: c.threePhaseKva(3.5 * inOf("1-02")), transientReactance: 0.2 });
    near(g.dip * 100, 13.4);
    near(g.kwShare, 0.734);
    near(g.sustained, 2165);
  });
  it("batteries", () => {
    const b = c.upsBattery({ kw: 20, minutes: 15, efficiency: 0.94, batteryVoltage: 384, rateFactor: 0.5, ageing: 0.8 });
    near(b.naiveAh, 13.9);
    near(b.neededAh, 34.6);
    near(97.2 - c.dcDrop(20, 40, 10), 93.8);
    near(97.2 - c.dcDrop(20, 40, 6), 91.6);
  });
});
