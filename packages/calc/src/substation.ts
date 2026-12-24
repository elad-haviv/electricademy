import { assertPositive } from "./validate";

/** Rooms, high-voltage protection, surge protection and analog signals. */

/** Losses of a transformer (kW) at a load fraction β: P0 + Pk·β². */
export const transformerLosses = (noLoadKw: number, loadKw: number, load: number): number => noLoadKw + loadKw * load * load;

/** Air flow (m³/h) that carries `kw` of heat away with a temperature rise of `rise` K. */
export function coolingAirflow(kw: number, rise: number): number {
  assertPositive(kw, "kw");
  assertPositive(rise, "rise");
  return (kw / (1.2 * 1.005 * rise)) * 3600;
}

/** Openings (m²) for natural ventilation at about 15 K: S = 0.18·P/√H in, a tenth more out. */
export function ventilationOpenings(kw: number, heightM: number) {
  assertPositive(heightM, "heightM");
  const inlet = (0.18 * kw) / Math.sqrt(heightM);
  return { inlet, outlet: 1.1 * inlet };
}

/** Operating time (s) of a normal-inverse relay: t = 0.14·k / ((I/Is)^0.02 − 1); null below its setting. */
export function normalInverseTime(current: number, setting: number, multiplier: number): number | null {
  assertPositive(current, "current");
  assertPositive(setting, "setting");
  assertPositive(multiplier, "multiplier");
  return current <= setting ? null : (0.14 * multiplier) / ((current / setting) ** 0.02 - 1);
}

/** Melting time (s) of a synthetic HV fuse curve: a straight log-log line through 10 s at 3.2·In and 0.1 s at 12·In. For teaching only. */
export function teachingFuseTime(current: number, rated: number): number {
  assertPositive(current, "current");
  assertPositive(rated, "rated");
  const slope = Math.log(100) / Math.log(12 / 3.2);
  return 0.1 * ((12 * rated) / current) ** slope;
}

/** Voltage (kV) between the conductors at a board with a surge arrester: its protection level plus the drop on its leads. */
export function surgeLevel(upKv: number, leadM: number, peakKa = 10, frontUs = 8): number {
  assertPositive(upKv, "upKv");
  return upKv + (leadM * peakKa) / frontUs;
}

/** A 4–20 mA signal on an input card that reads 0–20 mA as 0…fullScale. */
export function analogSignal(value: number, low: number, high: number, fullScale = 27648) {
  if (high <= low) throw new Error("the range must rise");
  const share = (value - low) / (high - low);
  const milliamps = 4 + 16 * share;
  return { milliamps, counts: (milliamps / 20) * fullScale };
}
