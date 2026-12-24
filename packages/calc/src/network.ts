import { resistivityAt } from "./cable";
import type { ConductorMaterial } from "./constants";
import type { Impedance } from "./motors";
import { assertFinite, assertPositive } from "./validate";

/**
 * Short-circuit currents of an LV installation fed by its own transformer, after IEC 60909: the source
 * behind the main board, the motors' contribution, and the largest and smallest current at the end of a line.
 */

const SQRT3 = Math.sqrt(3);
/** Voltage factors for LV systems with a tolerance of +10%. */
export const C_MAX = 1.1;
export const C_MIN = 0.9;
/** Reactance of LV cables (Ω/km). */
export const CABLE_REACTANCE = 0.08;

export const addZ = (...zs: Impedance[]): Impedance => ({ r: zs.reduce((s, z) => s + z.r, 0), x: zs.reduce((s, z) => s + z.x, 0) });
export const scaleZ = (z: Impedance, k: number): Impedance => ({ r: z.r * k, x: z.x * k });
export const absZ = (z: Impedance): number => Math.hypot(z.r, z.x);

/** Impedance of a transformer on its LV side (Ω), from uk (%) and its load losses (kW). */
export function transformerImpedance(ratedKva: number, ukPercent: number, loadLossKw: number, voltage = 400): Impedance {
  assertPositive(ratedKva, "ratedKva");
  assertPositive(ukPercent, "ukPercent");
  const base = (voltage * voltage) / (ratedKva * 1000);
  const r = loadLossKw / ratedKva;
  const uk = ukPercent / 100;
  if (r >= uk) throw new Error("load losses do not fit the short-circuit voltage");
  return { r: r * base, x: Math.sqrt(uk * uk - r * r) * base };
}

/** Impedance of the network ahead of the transformer, seen on the LV side (Ω), from its fault level (MVA). */
export function networkImpedance(faultLevelMva: number, voltageFactor = C_MAX, voltage = 400): Impedance {
  assertPositive(faultLevelMva, "faultLevelMva");
  const z = (voltageFactor * voltage * voltage) / (faultLevelMva * 1e6);
  const x = 0.995 * z;
  return { r: 0.1 * x, x };
}

/** Correction factor of IEC 60909 for the impedance of a network transformer. */
export function transformerCorrection(ratedKva: number, ukPercent: number, loadLossKw: number, voltageFactor = C_MAX): number {
  const { x } = transformerImpedance(ratedKva, ukPercent, loadLossKw, 1000);
  const perUnit = x / (1e6 / (ratedKva * 1000));
  return (0.95 * voltageFactor) / (1 + 0.6 * perUnit);
}

export interface SourceInput {
  faultLevelMva: number;
  ratedKva: number;
  ukPercent: number;
  loadLossKw: number;
  /** Equal transformers in parallel. Defaults to 1. */
  transformers?: number;
  /** Rated current of the motors that may run together, without those on converters (A). */
  motorCurrent?: number;
  /** Starting multiple of the motors; their contribution is this times their rated current. Defaults to 5. */
  motorMultiple?: number;
  voltage?: number;
}

/** Largest short-circuit current at the main board: transformer, motors, total and peak. */
export function mainBoardFault(input: SourceInput) {
  const { faultLevelMva, ratedKva, ukPercent, loadLossKw, transformers = 1, motorCurrent = 0, motorMultiple = 5, voltage = 400 } = input;
  const network = networkImpedance(faultLevelMva, C_MAX, voltage);
  const correction = transformerCorrection(ratedKva, ukPercent, loadLossKw);
  const transformer = transformerImpedance(ratedKva, ukPercent, loadLossKw, voltage);
  const z = addZ(network, scaleZ(transformer, correction / transformers));
  const transformerKa = (C_MAX * voltage) / (SQRT3 * absZ(z)) / 1000;
  const motorKa = (motorMultiple * motorCurrent) / 1000;
  const kappa = 1.02 + 0.98 * Math.exp((-3 * z.r) / z.x);
  const peakKa = Math.SQRT2 * (kappa * transformerKa + 1.3 * motorKa);
  // The motors as an impedance in parallel with the source, for faults further down the installation.
  let source = z;
  if (motorKa > 0) {
    const zm = (C_MAX * voltage) / (SQRT3 * motorKa * 1000);
    source = parallelZ(z, { r: (zm * 0.42) / Math.hypot(0.42, 1), x: zm / Math.hypot(0.42, 1) });
  }
  return { network, transformer, correction, impedance: z, source, transformerKa, motorKa, totalKa: transformerKa + motorKa, kappa, peakKa };
}

export function parallelZ(a: Impedance, b: Impedance): Impedance {
  // Y = 1/a + 1/b, then invert.
  const da = a.r * a.r + a.x * a.x;
  const db = b.r * b.r + b.x * b.x;
  const g = a.r / da + b.r / db;
  const s = a.x / da + b.x / db;
  const d = g * g + s * s;
  return { r: g / d, x: s / d };
}

/** The quick estimate I = In / uk (kA): no voltage factor, no motors, an infinite network. */
export function quickFaultKa(ratedKva: number, ukPercent: number, voltage = 400): number {
  return ratedKva / (SQRT3 * voltage) / (ukPercent / 100);
}

export interface LineInput {
  lengthM: number;
  section: number;
  /** Protective conductor section (mm²), of the whole line. */
  protective: number;
  /** Equal cables in parallel. Defaults to 1. */
  parallel?: number;
  material?: ConductorMaterial;
}

/** Impedance of one conductor of a line (Ω), at the given conductor temperature. */
export function conductorImpedance(section: number, lengthM: number, temperatureC: number, parallel = 1, material: ConductorMaterial = "copper"): Impedance {
  assertPositive(section, "section");
  assertPositive(lengthM, "lengthM");
  assertPositive(parallel, "parallel");
  return { r: (resistivityAt(material, temperatureC) * lengthM) / section / parallel, x: (CABLE_REACTANCE * lengthM) / 1000 / parallel };
}

/** Largest three-phase current (kA) at the end of lines in series: cold conductors, all sources. */
export function lineEndMaxKa(source: Impedance, lines: readonly LineInput[], voltage = 400): number {
  const z = lines.reduce((s, l) => addZ(s, conductorImpedance(l.section, l.lengthM, 20, l.parallel, l.material)), source);
  return (C_MAX * voltage) / (SQRT3 * absZ(z)) / 1000;
}

/** Fault loop ahead of the lines for a phase-to-PE fault behind a Dyn transformer (Ω). */
export function loopSource(input: Pick<SourceInput, "faultLevelMva" | "ratedKva" | "ukPercent" | "loadLossKw" | "voltage">): Impedance {
  // Of the network, two thirds appear in the loop of a single-phase fault through a Dyn transformer.
  return addZ(scaleZ(networkImpedance(input.faultLevelMva, C_MAX, input.voltage), 2 / 3), transformerImpedance(input.ratedKva, input.ukPercent, input.loadLossKw, input.voltage));
}

/** Loop impedance and smallest phase-to-PE current (A) at the end of lines in series: hot conductors, lowest voltage. */
export function lineEndMin(sourceLoop: Impedance, lines: readonly LineInput[], temperatureC = 90, voltage = 400) {
  const z = lines.reduce(
    (s, l) => addZ(s, conductorImpedance(l.section, l.lengthM, temperatureC, l.parallel, l.material), conductorImpedance(l.protective, l.lengthM, temperatureC, 1, l.material)),
    sourceLoop,
  );
  const loop = absZ(z);
  return { impedance: z, loop, current: (C_MIN * voltage) / (SQRT3 * loop) };
}

/** Heat (A²s) a conductor withstands from its working to its final temperature: (k·S)². */
export function withstandEnergy(section: number, insulation: 70 | 90, material: ConductorMaterial = "copper"): number {
  assertPositive(section, "section");
  const k = material === "copper" ? (insulation === 90 ? 143 : 115) : insulation === 90 ? 94 : 76;
  return (k * section) ** 2;
}

/** Whether a magnetic release set at `setting` A with a tolerance (0.2 = ±20%) trips for certain at `current` A. */
export function certainTrip(setting: number, current: number, tolerance = 0.2) {
  assertPositive(setting, "setting");
  assertFinite(current, "current");
  const needed = setting * (1 + tolerance);
  return { needed, certain: current >= needed };
}

/** Load sharing of two transformers in parallel, in proportion to S/uk, and the largest total that overloads neither (kVA). */
export function parallelShare(total: number, a: { kva: number; uk: number }, b: { kva: number; uk: number }) {
  assertPositive(total, "total");
  const ya = a.kva / a.uk;
  const yb = b.kva / b.uk;
  const shareA = ya / (ya + yb);
  return { a: total * shareA, b: total * (1 - shareA), maxTotal: Math.min(a.kva / shareA, b.kva / (1 - shareA)) };
}
