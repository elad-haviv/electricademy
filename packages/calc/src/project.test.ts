import { describe, expect, it } from "vitest";
import {
  designApparentPower,
  dropVerdict,
  FOOD_PLANT,
  foodPlantLoads,
  ilMethod,
  ilRatings,
  loadRow,
  overloadCheck,
  pathVoltageDrop,
  roundTo,
  smallSectionDeviceLimit,
  summarizeLoads,
  voltageDropByConvention,
  voltageDropShort,
} from "./index";

/**
 * The published figures of the final-project course's example facility (food plant, phase A).
 * If one of these fails, a number printed in a lesson is wrong.
 */

const rowsOf = (panel: string, withSubPanels = true) => foodPlantLoads(panel, withSubPanels).map(loadRow);

describe("loadRow", () => {
  it("motor row: shaft power, efficiency, demand factor (1-04, condenser fans)", () => {
    const fans = FOOD_PLANT.loads.find((l) => l.id === "1-04")!;
    const r = loadRow(fans);
    expect(r.unitInputKw).toBeCloseTo(5.5 / 0.895, 6);
    expect(roundTo(r.unitCurrent, 1)).toBe(11.1);
    expect(roundTo(r.installedKw, 2)).toBe(36.87);
    expect(roundTo(r.demandKw, 1)).toBe(29.5);
    expect(roundTo(r.demandKvar, 1)).toBe(22.1);
  });
  it("single-phase row uses the phase voltage (5-01)", () => {
    const row = FOOD_PLANT.loads.find((l) => l.id === "5-01")!;
    expect(row.phases).toBe(1);
    const r = loadRow(row);
    expect(r.unitCurrent).toBeCloseTo((row.ratedPowerKw / row.efficiency) * 1000 / (230 * row.powerFactor), 6);
  });
  it("a purely resistive row has no reactive power (1-06, defrost heaters)", () => {
    const r = loadRow(FOOD_PLANT.loads.find((l) => l.id === "1-06")!);
    expect(roundTo(r.demandKw, 1)).toBe(12);
    expect(r.demandKvar).toBeCloseTo(0, 9);
  });
  it("rejects impossible inputs", () => {
    const base = { quantity: 1, ratedPowerKw: 1, efficiency: 0.9, powerFactor: 0.8, demandFactor: 1, phases: 3 as const };
    expect(() => loadRow({ ...base, powerFactor: 1.8 })).toThrow();
    expect(() => loadRow({ ...base, efficiency: 0 })).toThrow();
    expect(() => loadRow({ ...base, demandFactor: -0.1 })).toThrow();
    expect(() => loadRow({ ...base, quantity: 0 })).toThrow();
  });
});

describe("roundTo", () => {
  it("rounds half away from zero despite binary noise", () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(29.497, 1)).toBe(29.5);
    expect(roundTo(-2.45, 1)).toBe(-2.5);
  });
});

describe("example facility: load table", () => {
  it("has 35 rows", () => {
    expect(FOOD_PLANT.loads).toHaveLength(35);
  });

  // [panel, with sub-panels, P kW, Q kvar, S kVA, feeder current A]
  const panels: [string, boolean, number, number, number, number][] = [
    ["MDB", false, 10.0, 3.3, 10.5, 15],
    ["1", true, 295.4, 156.0, 334.1, 482],
    ["2", true, 59.5, 37.9, 70.5, 102],
    ["3", true, 117.0, 69.0, 135.8, 196],
    ["4", true, 78.1, 50.5, 93.0, 134],
    ["5", true, 35.8, 14.8, 38.7, 56],
    ["5.1", true, 16.4, 7.4, 18.0, 26],
    ["6", true, 66.4, 26.0, 71.3, 103],
    ["7", true, 33.7, 20.7, 39.5, 57],
  ];
  it.each(panels)("panel %s", (panel, withSub, p, q, s, i) => {
    const sum = summarizeLoads(rowsOf(panel, withSub));
    expect(sum.demandKw).toBe(p);
    expect(sum.demandKvar).toBe(q);
    expect(roundTo(sum.apparentKva, 1)).toBe(s);
    expect(Math.round(sum.current)).toBe(i);
  });

  it("whole installation, before and after simultaneity", () => {
    const all = FOOD_PLANT.loads.map(loadRow);
    const sum = summarizeLoads(all);
    expect(roundTo(sum.installedKw, 1)).toBe(1018.4);
    expect(sum.demandKw).toBe(695.9);
    expect(sum.demandKvar).toBe(378.2);

    const main = summarizeLoads(all, { simultaneity: FOOD_PLANT.simultaneity });
    expect(main.demandKw).toBe(591.5);
    expect(main.demandKvar).toBe(321.5);
    expect(roundTo(main.apparentKva, 1)).toBe(673.2);
    expect(roundTo(main.powerFactor, 2)).toBe(0.88);
  });

  it("design apparent power at the design power factor, and the 1,000 kVA transformer's loading", () => {
    const main = summarizeLoads(FOOD_PLANT.loads.map(loadRow), { simultaneity: FOOD_PLANT.simultaneity });
    const s = designApparentPower(main.demandKw, FOOD_PLANT.designPowerFactor);
    expect(Math.round(s)).toBe(739);
    expect(Math.round((s / 1000) * 100)).toBe(74);
    expect(Math.round((s / 800) * 100)).toBe(92);
  });
});

describe("example facility: the 180 m feeder to the pump house (W7)", () => {
  const feeder = { phases: 3 as const, voltage: 400, current: 57, length: 180, powerFactor: 0.85, insulation: 90 as const };

  it("working current of the feeder is 57 A", () => {
    expect(Math.round(summarizeLoads(rowsOf("7")).current)).toBe(57);
  });

  it("voltage drop by the course convention (90°C, with reactance)", () => {
    const pct = (section: number) => roundTo(voltageDropByConvention({ ...feeder, section }).percent, 2);
    expect(pct(16)).toBe(5.45);
    expect(pct(25)).toBe(3.56);
    expect(pct(35)).toBe(2.59);
    expect(pct(50)).toBe(1.87);
    expect(roundTo(voltageDropByConvention({ ...feeder, section: 35 }).volts, 2)).toBe(10.38);
  });

  it("the short formula gives a smaller drop for the same cable", () => {
    const short = voltageDropShort({ phases: 3, voltage: 400, current: 57, length: 180, section: 35, powerFactor: 0.85 });
    expect(roundTo(short.percent, 2)).toBe(1.93);
  });

  it("three-state verdict against a 2% allotment for the feeders", () => {
    const verdict = (section: number) => dropVerdict(voltageDropByConvention({ ...feeder, section }).percent, 2);
    expect(verdict(25)).toBe("over-limit");
    expect(verdict(35)).toBe("over-budget");
    expect(verdict(50)).toBe("ok");
  });

  it("ampacity of XLPE copper buried in a duct (table 90.6) and the overload conditions with an 80 A breaker", () => {
    const iz = new Map(ilRatings(90, ilMethod("ל").table, "copper", 3));
    expect(iz.get(16)).toBe(73);
    expect(iz.get(25)).toBe(94);
    expect(iz.get(50)).toBe(134);

    const check = (section: number) =>
      overloadCheck({ designCurrent: 57, ratedCurrent: 80, correctedAmpacity: iz.get(section)!, device: "adjustable" });
    expect(check(16).ok).toBe(false); // In 80 A > I'z 73 A
    expect(check(16).ratedWithinAmpacity).toBe(false);
    const c25 = check(25);
    expect(c25.ok).toBe(true);
    expect(c25.trippingCurrent).toBeCloseTo(104, 6);
    expect(roundTo(c25.trippingLimit, 1)).toBe(136.3);
  });

  it("the whole path to pump 1: feeder plus final circuit", () => {
    const pump = (section: number) =>
      voltageDropByConvention({ phases: 3, voltage: 400, current: 34, length: 25, powerFactor: 0.85, insulation: 90, section }).percent;
    const feederPct = (section: number) => voltageDropByConvention({ ...feeder, section }).percent;
    expect(roundTo(pump(10), 2)).toBe(0.71);
    expect(roundTo(pump(16), 2)).toBe(0.45);
    expect(pathVoltageDrop([feederPct(35), pump(10)])).toBe(3.3); // the student's mistake hides this
    expect(pathVoltageDrop([feederPct(35), pump(16)])).toBe(3.04); // enlarging the short cable is not enough
    expect(pathVoltageDrop([feederPct(50), pump(10)])).toBe(2.58); // the fix
  });
});

describe("small sections of 70°C insulation, regulation 6(ו)", () => {
  it("limits the device to 10 A for 1.5 mm² and 16 A for 2.5 mm²", () => {
    expect(smallSectionDeviceLimit(70, 1.5)).toBe(10);
    expect(smallSectionDeviceLimit(70, 2.5)).toBe(16);
    expect(smallSectionDeviceLimit(70, 4)).toBeNull();
    expect(smallSectionDeviceLimit(90, 1.5)).toBeNull();
  });
});
