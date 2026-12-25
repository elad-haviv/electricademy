import { describe, expect, it } from "vitest";
import { bridgeEnergy, capacitorCellEnergy } from "./backup";

describe("energy of a backup source", () => {
  it("grows with the load and the time, and covers the inverter's losses", () => {
    expect(bridgeEnergy({ kw: 360, seconds: 10, efficiency: 1 })).toBeCloseTo(1, 9);
    expect(bridgeEnergy({ kw: 400, seconds: 15, efficiency: 0.95 })).toBeCloseTo(1.754, 3);
  });
  it("gives three quarters of a capacitor's energy down to half its voltage", () => {
    const usable = capacitorCellEnergy({ farads: 3000, ratedVoltage: 2.7, minVoltage: 1.35 });
    expect(usable).toBeCloseTo((0.75 * 0.5 * 3000 * 2.7 ** 2) / 3600, 9);
    expect(() => capacitorCellEnergy({ farads: 3000, ratedVoltage: 2.7, minVoltage: 2.7 })).toThrow(RangeError);
  });
});
