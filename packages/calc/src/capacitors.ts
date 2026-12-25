import { assertFraction, assertPositive } from "./validate";

/** Power-factor correction at the main board. */

const tan = (pf: number) => Math.sqrt(1 - pf * pf) / pf;

/** Reactive power to install (kvar): Qc = P·(tan φ1 − tan φ2). */
export function correctionKvar(activeKw: number, from: number, to: number): number {
  assertPositive(activeKw, "activeKw");
  assertFraction(from, "from");
  assertFraction(to, "to");
  return activeKw * (tan(from) - tan(to));
}

export function capacitorCurrent(kvar: number, voltage = 400): number {
  assertPositive(kvar, "kvar");
  return (kvar * 1000) / (Math.sqrt(3) * voltage);
}

/** One step of a delta-connected bank: branch capacitance (µF) and the largest discharge resistor (Ω) that brings it to 50 V in time. */
export function dischargeResistor(kvar: number, seconds = 60, voltage = 400) {
  assertPositive(kvar, "kvar");
  const farads = (kvar * 1000) / 3 / (2 * Math.PI * 50 * voltage ** 2);
  const ohms = seconds / (farads * Math.log((voltage * Math.SQRT2) / 50));
  return { microfarads: farads * 1e6, ohms, watts: voltage ** 2 / ohms };
}

/** Order of the harmonic at which the bank resonates with the network: n = √(Sk/Qc). */
export function resonanceOrder(faultLevelMva: number, kvar: number): number {
  assertPositive(faultLevelMva, "faultLevelMva");
  assertPositive(kvar, "kvar");
  return Math.sqrt((faultLevelMva * 1000) / kvar);
}
