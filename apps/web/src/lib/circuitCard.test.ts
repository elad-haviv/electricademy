import { describe, expect, it } from "vitest";
import { evaluateCircuit, EXAMPLE_FEEDER_W7, panelDemand, tryEvaluateCircuit } from "./circuitCard";
import { emptyProjectFile, exampleProjectFile, isCircuitStale, nextLoadId, nextPanelId, projectFileSchema, type ProjectCircuit } from "./projectFile";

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

  it("25 mm² carries the load but fails the regulation's 3% on its own", () => {
    const r = evaluateCircuit(EXAMPLE_FEEDER_W7);
    expect(r.overload).toMatchObject({ designWithinRated: true, ratedWithinAmpacity: true, trippingCurrent: 104, trippingWithinLimit: true, ok: true });
    expect(r.overload!.trippingLimit).toBeCloseTo(136.3, 6);
    expect(r.drop.percent).toBe(3.56);
    expect(r.verdict).toBe("over-limit");
  });

  it("35 mm² is within 3% but above the 2% the designer allotted; 50 mm² is within both", () => {
    const s35 = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35 });
    expect(s35.drop).toEqual({ volts: 10.38, percent: 2.59 });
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
    expect(r.overload).toMatchObject({ ratedWithinAmpacity: false, ok: false });
    expect(r.drop.percent).toBe(5.45);
  });

  it("applies temperature and grouping factors to the ampacity", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, ambientC: 35, grouping: { arrangement: "t7", circuits: 3, spacing: 1 } });
    expect(r.temperatureFactor).toBe(0.96);
    expect(r.groupingFactor).toBe(0.85);
    expect(r.correctedAmpacity).toBe(76.7);
    expect(r.overload!.ratedWithinAmpacity).toBe(false);
  });

  it("applies regulation 6(ו) to the small sections of 70°C insulation", () => {
    const base = { ...EXAMPLE_FEEDER_W7, insulation: 70 as const, method: "ג", ambientC: 35, section: 2.5, designCurrent: 14, lengthM: 20 };
    const r20 = evaluateCircuit({ ...base, ratedCurrent: 20, device: "mcb" });
    expect(r20.correctedAmpacity).toBe(20);
    expect(r20.overload!.ok).toBe(true);
    expect(r20.smallSectionLimit).toBe(16);
    expect(r20.loadingOk).toBe(false);
    expect(evaluateCircuit({ ...base, ratedCurrent: 16, device: "mcb" }).loadingOk).toBe(true);
  });

  it("gives the resistance a hand calculation needs", () => {
    expect(evaluateCircuit({ ...EXAMPLE_FEEDER_W7, section: 35 }).resistancePerKm).toBe(0.6376);
  });

  it("reports a section the table does not hold instead of inventing a value", () => {
    const r = evaluateCircuit({ ...EXAMPLE_FEEDER_W7, method: "יג", material: "aluminium" });
    expect(r.tabulatedAmpacity).toBeNull();
    expect(r.overload).toBeNull();
    expect(tryEvaluateCircuit({ ...EXAMPLE_FEEDER_W7, insulation: 70, ambientC: 70 })).toMatchObject({ ok: false });
  });
});

describe("project file", () => {
  it("the example facility is a valid file and gives the published panel currents", () => {
    const file = exampleProjectFile();
    expect(projectFileSchema.safeParse(file).success).toBe(true);
    expect(panelDemand(file, "1")).toEqual({ current: 482, powerFactor: 0.88 });
    expect(panelDemand(file, "7")?.current).toBe(57);
    expect(panelDemand(emptyProjectFile(), "MDB")).toBeNull();
  });

  it("numbers rows and panels without reusing an id", () => {
    expect(nextLoadId("3", [])).toBe("3-01");
    expect(nextLoadId("3", [{ id: "3-01", panel: "3" }, { id: "3-03", panel: "3" }])).toBe("3-02");
    expect(nextLoadId("MDB", [])).toBe("0-01");
    expect(nextPanelId([{ id: "MDB", name: "לוח ראשי" }, { id: "1", name: "א" }])).toBe("2");
  });

  it("marks a circuit card for re-checking once the load table changed after it was saved", () => {
    const file = { ...emptyProjectFile(), loadsRevision: 4 };
    const card = { loadsRevision: 4 } as ProjectCircuit;
    expect(isCircuitStale(file, card)).toBe(false);
    expect(isCircuitStale({ ...file, loadsRevision: 5 }, card)).toBe(true);
  });
});
