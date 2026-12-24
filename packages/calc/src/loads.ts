import type { Phases } from "./basic";
import { assertFinite, assertPositive } from "./validate";

/**
 * Load table of an installation (טבלת עומסים): one row per consumer or group of identical consumers.
 * Used by the final-project course; every figure of its example facility is checked against these functions.
 */

/** What a row's rated power means: shaft power for a motor (also when fed by a drive), input power otherwise. */
export type LoadKind = "motor" | "vfd" | "electric";

export interface LoadRowInput {
  /** Number of identical units in the row. */
  quantity: number;
  /** Rated power of one unit (kW). Motor: mechanical power on the shaft. Other loads: electrical input. */
  ratedPowerKw: number;
  /** Efficiency, 0–1 (1 for a load whose rated power is already electrical). For a drive-fed motor: motor × drive. */
  efficiency: number;
  /** cos φ, 0–1. For a drive-fed motor: the displacement factor at the drive's input. */
  powerFactor: number;
  /** Demand factor of the row, 0–1: average loading and the share of units that run. */
  demandFactor: number;
  phases: Phases;
  /** Line-to-line voltage for three-phase, phase voltage for single-phase (V). Defaults to 400 / 230. */
  voltage?: number;
}

export interface LoadRowResult {
  /** Electrical input power of one unit (kW): P / η. */
  unitInputKw: number;
  /** Rated current of one unit (A). */
  unitCurrent: number;
  /** Installed electrical power of the row (kW): n · P / η. */
  installedKw: number;
  /** Demand active power of the row (kW): installed · demand factor. */
  demandKw: number;
  /** Demand reactive power of the row (kvar): demand P · tan φ. */
  demandKvar: number;
}

function assertFraction(value: number, name: string, allowZero: boolean): void {
  assertFinite(value, name);
  if (value > 1 || value < 0 || (!allowZero && value === 0)) {
    throw new Error(`${name} must be ${allowZero ? "between 0 and 1" : "greater than 0 and at most 1"}`);
  }
}

/** One row of the load table. Results are exact; rounding is applied when rows are summed. */
export function loadRow(input: LoadRowInput): LoadRowResult {
  const { quantity, ratedPowerKw, efficiency, powerFactor, demandFactor, phases } = input;
  assertPositive(quantity, "quantity");
  assertPositive(ratedPowerKw, "ratedPowerKw");
  assertFraction(efficiency, "efficiency", false);
  assertFraction(powerFactor, "powerFactor", false);
  assertFraction(demandFactor, "demandFactor", true);
  const voltage = input.voltage ?? (phases === 3 ? 400 : 230);
  assertPositive(voltage, "voltage");

  const unitInputKw = ratedPowerKw / efficiency;
  const k = phases === 3 ? Math.sqrt(3) : 1;
  const unitCurrent = (unitInputKw * 1000) / (k * voltage * powerFactor);
  const installedKw = quantity * unitInputKw;
  const demandKw = installedKw * demandFactor;
  const tanPhi = Math.sqrt(1 - powerFactor * powerFactor) / powerFactor;
  return { unitInputKw, unitCurrent, installedKw, demandKw, demandKvar: demandKw * tanPhi };
}

/** Rounds half away from zero to `decimals` places, tolerant of binary floating-point noise. */
export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  const scaled = value * f;
  return (Math.sign(scaled) * Math.round(Math.abs(scaled) + 1e-9)) / f;
}

export interface LoadSummaryOptions {
  /** Decimals each row's P and Q are rounded to before they are summed. Defaults to 1 (0.1 kW). */
  decimals?: number;
  /** Simultaneity factor applied to the sums (between the panels of a board). Defaults to 1. */
  simultaneity?: number;
  /** Line-to-line voltage for the feeder current (V). Defaults to 400. */
  voltage?: number;
}

export interface LoadSummary {
  /** Sum of the installed electrical power (kW), not rounded per row. */
  installedKw: number;
  /** Demand active power (kW). */
  demandKw: number;
  /** Demand reactive power (kvar). */
  demandKvar: number;
  /** Apparent power from the rounded P and Q (kVA). */
  apparentKva: number;
  /** cos φ of the sum: P / S (1 when there is no load). */
  powerFactor: number;
  /** Three-phase current of the sum (A). */
  current: number;
}

/**
 * Sums load rows with the course's rounding rule: each row's demand P and Q are rounded first,
 * the totals are the sums of the rounded rows, and S, cos φ and the current follow from those totals.
 * A hand calculation from the printed table therefore gives exactly the same numbers.
 */
export function summarizeLoads(
  rows: readonly Pick<LoadRowResult, "installedKw" | "demandKw" | "demandKvar">[],
  options: LoadSummaryOptions = {},
): LoadSummary {
  const decimals = options.decimals ?? 1;
  const ks = options.simultaneity ?? 1;
  const voltage = options.voltage ?? 400;
  assertFraction(ks, "simultaneity", false);
  assertPositive(voltage, "voltage");

  let installedKw = 0;
  let p = 0;
  let q = 0;
  for (const row of rows) {
    installedKw += row.installedKw;
    p += roundTo(row.demandKw, decimals);
    q += roundTo(row.demandKvar, decimals);
  }
  const demandKw = roundTo(roundTo(p, decimals) * ks, decimals);
  const demandKvar = roundTo(roundTo(q, decimals) * ks, decimals);
  const apparentKva = Math.hypot(demandKw, demandKvar);
  return {
    installedKw,
    demandKw,
    demandKvar,
    apparentKva,
    powerFactor: apparentKva > 0 ? demandKw / apparentKva : 1,
    current: (apparentKva * 1000) / (Math.sqrt(3) * voltage),
  };
}

/** Apparent power (kVA) a transformer or feeder is sized for: demand P at the chosen design power factor. */
export function designApparentPower(demandKw: number, designPowerFactor: number): number {
  assertFinite(demandKw, "demandKw");
  assertFraction(designPowerFactor, "designPowerFactor", false);
  return demandKw / designPowerFactor;
}
