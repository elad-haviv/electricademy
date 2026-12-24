import { describe, expect, it } from "vitest";
import { attempt, diagnoseCurrentGuess, diagnoseDropGuess, evaluateAmpacity, evaluateCircuit, evaluateDrop, evaluateSaved, EXAMPLE_FEEDER_W7, panelDemand, upstreamDrop, type CircuitChoices } from "./circuitCard";
import {
  canFeedFrom,
  emptyProjectFile,
  exampleProjectFile,
  isCircuitStale,
  nextLoadId,
  nextPanelId,
  panelLinksValid,
  panelLoads,
  projectFileSchema,
  subPanelIds,
  type ProjectCircuit,
} from "./projectFile";

/** The final circuit of one pump, fed from panel ל-7 of the example facility. */
const PUMP_CIRCUIT: CircuitChoices = { ...EXAMPLE_FEEDER_W7, designCurrent: 34, ratedCurrent: 40, lengthM: 25, section: 10, dropBudgetPercent: 1, method: "יד", ambientC: 35 };

const saved = (id: string, c: CircuitChoices): ProjectCircuit => ({ ...c, id, name: id, sourcePanel: null, reason: "נימוק לבדיקה בלבד", loadsRevision: 0, savedAt: "2026-12-22T00:00:00.000Z" });

describe("evaluateCircuit: feeder W7 of the example facility", () => {
  it("reads table 90.6 and applies the factors", () => {
    const r = evaluateCircuit(EXAMPLE_FEEDER_W7);
    expect(r.tableLabel).toBe("90.6");
    expect(r.tabulatedAmpacity).toBe(94);
    expect(r.temperatureTable).toBe(2);
    expect(r.temperatureFactor).toBe(1);
    expect(r.groupingFactor).toBe(1);
    expect(r.correctedAmpacity).toBe(94);
  });

  it("25 mm² carries the load, and on its own is already above 3%", () => {
    const r = evaluateCircuit(EXAMPLE_FEEDER_W7);
    expect(r.overload).toMatchObject({ designWithinRated: true, ratedWithinAmpacity: true, trippingCurrent: 104, trippingWithinLimit: true });
    expect(r.overload!.trippingLimit).toBeCloseTo(136.3, 6);
    expect(r.loadingState).toBe("ok");
    expect(r.drop.percent).toBe(3.56);
    expect(r.verdict).toBe("over-limit");
  });

  it("35 mm² is within 3% but above the 2% the designer allotted; 50 mm² is within both", () => {
    const s35 = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35 });
    expect(s35.drop).toEqual({ volts: 10.38, percent: 2.59 });
    expect(s35.dropVolts3).toBe(10.379);
    expect(s35.verdict).toBe("over-budget");
    expect(s35.remainingPercent).toBe(0.41);
    expect(s35.shortPercent).toBe(1.93);
    const s50 = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 50 });
    expect(s50.drop.percent).toBe(1.87);
    expect(s50.verdict).toBe("ok");
  });

  it("a 16 mm² cable is below the breaker's rating", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 16 });
    expect(r.correctedAmpacity).toBe(73);
    expect(r.overload).toMatchObject({ ratedWithinAmpacity: false });
    expect(r.loadingState).toBe("fail");
    expect(r.drop.percent).toBe(5.45);
  });

  it("applies temperature and grouping factors to the ampacity", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, ambientC: 35, grouping: { arrangement: "t7", circuits: 3, spacing: 1 } });
    expect(r.temperatureFactor).toBe(0.96);
    expect(r.groupingFactor).toBe(0.85);
    expect(r.correctedAmpacity).toBe(76.7);
    expect(r.loadingState).toBe("fail");
  });

  it("gives a single cable fixed under a ceiling its factor of 0.95 (first schedule, table 4, row 3)", () => {
    const r = evaluateAmpacity({ ...EXAMPLE_FEEDER_W7, method: "יב", ambientC: 35, grouping: { arrangement: "t4-3", circuits: 1, spacing: 0 } });
    expect(r.groupingFactor).toBe(0.95);
  });

  it("applies regulation 6(ו) to the small sections of 70°C insulation", () => {
    const base = { ...EXAMPLE_FEEDER_W7, insulation: 70 as const, method: "ג", ambientC: 35, section: 2.5, designCurrent: 14, lengthM: 20 };
    const r20 = evaluateCircuit({ ...base, ratedCurrent: 20, device: "mcb" });
    expect(r20.correctedAmpacity).toBe(20);
    expect(r20.overload).toMatchObject({ designWithinRated: true, ratedWithinAmpacity: true, trippingWithinLimit: true });
    expect(r20.smallSectionLimit).toBe(16);
    expect(r20.loadingState).toBe("fail");
    expect(evaluateCircuit({ ...base, ratedCurrent: 16, device: "mcb" }).loadingOk).toBe(true);
  });

  it("does not call a small fuse failed when regulation 6(א) gives no I2 for it", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, insulation: 70, method: "ג", ambientC: 35, section: 1.5, designCurrent: 6, ratedCurrent: 10, device: "fuse", lengthM: 10 });
    expect(r.overload!.trippingCurrent).toBeNull();
    expect(r.loadingState).toBe("incomplete");
    expect(r.loadingOk).toBe(false);
  });

  it("gives the resistance a hand calculation needs", () => {
    expect(evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35 }).resistancePerKm).toBe(0.6376);
  });

  it("reports a section the table does not hold instead of inventing a value", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, method: "יג", material: "aluminium" });
    expect(r.tabulatedAmpacity).toBeNull();
    expect(r.overload).toBeNull();
    expect(r.loadingState).toBeNull();
    expect(attempt(() => evaluateCircuit({ ...EXAMPLE_FEEDER_W7, insulation: 70, ambientC: 70 }))).toBeNull();
  });
});

describe("the path: the 3% is checked on the sum of the segments", () => {
  it("adds the feeder before a final circuit, as the lesson does: 1.87% + 0.71% = 2.58%", () => {
    const file = { circuits: { W7: saved("W7", { ...EXAMPLE_FEEDER_W7, section: 50 }), P1: saved("P1", { ...PUMP_CIRCUIT, upstreamId: "W7" }) } };
    const r = evaluateSaved(file, file.circuits.P1)!;
    expect(r.drop.percent).toBe(0.71);
    expect(r.upstreamPercent).toBe(1.87);
    expect(r.pathPercent).toBe(2.58);
    expect(r.remainingPercent).toBe(0.42);
    expect(r.verdict).toBe("ok");
  });

  it("fails a final circuit that is within its own allotment when the feeder before it used too much", () => {
    const file = { circuits: { W7: saved("W7", { ...EXAMPLE_FEEDER_W7, section: 35 }), P1: saved("P1", { ...PUMP_CIRCUIT, upstreamId: "W7" }) } };
    const r = evaluateSaved(file, file.circuits.P1)!;
    expect(r.withinBudget).toBe(true);
    expect(r.pathPercent).toBe(3.3);
    expect(r.verdict).toBe("over-limit");
  });

  it("uses the typed value when no earlier card is named, and survives a loop", () => {
    expect(evaluateCircuit({ ...PUMP_CIRCUIT, upstreamPercent: 2.4 }).verdict).toBe("over-limit");
    const loop = { circuits: { A: saved("A", { ...PUMP_CIRCUIT, upstreamId: "B" }), B: saved("B", { ...PUMP_CIRCUIT, upstreamId: "A" }) } };
    expect(upstreamDrop(loop, loop.circuits.A, "A").shown).toBe(0.71);
  });

  it("compares unrounded values: 2.0038% is above an allotment of 2%", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35, lengthM: 139 });
    expect(r.drop.percent).toBe(2);
    expect(r.verdict).toBe("over-budget");
    expect(evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35, lengthM: 138 }).verdict).toBe("ok");
  });
});

describe("recognising a learner's own calculation", () => {
  const c = { ...EXAMPLE_FEEDER_W7, section: 35 };
  const d = evaluateDrop(c);
  it("names the usual slips in a voltage-drop result", () => {
    expect(diagnoseDropGuess(1.93, c, d)).toContain("המקוצרת");
    expect(diagnoseDropGuess(10.38, c, d)).toContain("בוולטים");
    expect(diagnoseDropGuess(1.5, c, d)).toContain("√3");
    expect(diagnoseDropGuess(d.coldPercent, c, d)).toContain("20°C");
    expect(diagnoseDropGuess(0.4, c, d)).toBeNull();
  });
  it("names the usual slips in a rated current", () => {
    const load = { quantity: 6, efficiency: 0.895, powerFactor: 0.8, phases: 3 as const };
    expect(diagnoseCurrentGuess(9.9, load, 11.09)).toContain("הנצילות");
    expect(diagnoseCurrentGuess(8.9, load, 11.09)).toContain("cos φ");
    expect(diagnoseCurrentGuess(19.2, load, 11.09)).toContain("√3");
    expect(diagnoseCurrentGuess(66.5, load, 11.09)).toContain("כל היחידות");
    expect(diagnoseCurrentGuess(3, load, 11.09)).toBeNull();
  });
});

describe("project file", () => {
  it("the example facility is a valid file and gives the published feeder currents", () => {
    const file = exampleProjectFile();
    expect(projectFileSchema.safeParse(file).success).toBe(true);
    expect(panelLinksValid(file.panels)).toBe(true);
    expect(panelDemand(file, "1")).toEqual({ current: 482, powerFactor: 0.88 });
    expect(panelDemand(file, "7")?.current).toBe(57);
    expect(panelDemand(emptyProjectFile(), "MDB")).toBeNull();
  });

  it("a feeder carries its sub-panels, and the main board's entry stands for the whole installation", () => {
    const file = exampleProjectFile();
    expect(subPanelIds(file.panels, "5")).toEqual(["5.1"]);
    expect(panelLoads(file, "5", false).length).toBeLessThan(panelLoads(file, "5", true).length);
    expect(panelDemand(file, "5.1")?.current).toBe(26);
    expect(panelDemand(file, "5")?.current).toBe(56);
    expect(panelDemand(file, "MDB")).toEqual({ current: 972, powerFactor: 0.88 });
  });

  it("refuses feeding links that loop or point nowhere", () => {
    const panels = exampleProjectFile().panels;
    expect(canFeedFrom(panels, "5", "5.1")).toBe(false);
    expect(canFeedFrom(panels, "5", "5")).toBe(false);
    expect(canFeedFrom(panels, "5", "MDB")).toBe(false);
    expect(canFeedFrom(panels, "5.1", "6")).toBe(true);
    expect(panelLinksValid([{ id: "1", fedFrom: "2" }, { id: "2", fedFrom: "1" }])).toBe(false);
    expect(panelLinksValid([{ id: "1", fedFrom: "9" }])).toBe(false);
  });

  it("reads a file saved before the newer fields existed", () => {
    const old = { version: 1, panels: [{ id: "MDB", name: "לוח ראשי" }], loads: [{ id: "0-01", panel: "MDB", name: "מנוע", kind: "motor", quantity: 1, ratedPowerKw: 5, efficiency: 0.9, powerFactor: 0.8, demandFactor: 1, phases: 3 }], simultaneity: 1, loadsRevision: 1, circuits: {} };
    const parsed = projectFileSchema.parse(old);
    expect(parsed.panels[0]!.fedFrom).toBeNull();
    expect(parsed.loads[0]).toMatchObject({ note: "", start: null });
    expect(parsed.simultaneityNote).toBe("");
  });

  it("numbers rows and panels without reusing an id", () => {
    expect(nextLoadId("3", [])).toBe("3-01");
    expect(nextLoadId("3", [{ id: "3-01" }, { id: "3-03" }])).toBe("3-02");
    expect(nextLoadId("MDB", [])).toBe("0-01");
    expect(nextPanelId([{ id: "MDB" }, { id: "1" }])).toBe("2");
  });

  it("marks a circuit card for re-checking once the load table changed after it was saved", () => {
    expect(isCircuitStale({ loadsRevision: 4 }, { loadsRevision: 4 })).toBe(false);
    expect(isCircuitStale({ loadsRevision: 5 }, { loadsRevision: 4 })).toBe(true);
  });
});
