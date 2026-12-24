import { assertFraction, assertPositive } from "./validate";

/** Starting of motors: current, apparent power and the voltage dip it causes. */

export const STARTING_METHODS = ["dol", "star-delta", "soft", "vfd", "unit"] as const;
export type StartingMethod = (typeof STARTING_METHODS)[number];

/** Starting current (A) from the rated current and the multiple the method draws from the network. */
export function startingCurrent(ratedCurrent: number, multiple: number): number {
  assertPositive(ratedCurrent, "ratedCurrent");
  assertPositive(multiple, "multiple");
  return ratedCurrent * multiple;
}

export function threePhaseKva(current: number, voltage = 400): number {
  return (Math.sqrt(3) * voltage * current) / 1000;
}

/** RMS input current of a converter (A) from its fundamental current and its current distortion (0.4 = 40%). */
export function distortedCurrent(fundamental: number, thd: number): number {
  assertPositive(fundamental, "fundamental");
  return fundamental * Math.sqrt(1 + thd * thd);
}

export interface Impedance {
  /** Resistance (Ω). */
  r: number;
  /** Reactance (Ω). */
  x: number;
}

/** Voltage dip (%) that a current causes across an impedance: ΔU = √3·I·(R·cosφ + X·sinφ) / U. */
export function voltageDip(current: number, z: Impedance, powerFactor: number, voltage = 400): number {
  assertPositive(current, "current");
  assertFraction(powerFactor, "powerFactor", true);
  return ((Math.sqrt(3) * current * (z.r * powerFactor + z.x * Math.sqrt(1 - powerFactor * powerFactor))) / voltage) * 100;
}

/** Torque at a limited current, as a multiple of the rated torque: it falls with the square of the current. */
export function limitedTorque(directTorque: number, directMultiple: number, limitMultiple: number): number {
  assertPositive(directMultiple, "directMultiple");
  return directTorque * (limitMultiple / directMultiple) ** 2;
}

/** How many times longer a cold overload relay takes to trip at `multiple`·Ir than at 7.2·Ir (first-order thermal model). */
export function overloadTimeRatio(multiple: number): number {
  if (multiple <= 1) throw new Error("multiple must be above 1");
  const heat = (m: number) => Math.log((m * m) / (m * m - 1));
  return heat(multiple) / heat(7.2);
}
