import type { Phases } from "./basic";
import type { ConductorMaterial } from "./constants";
import { voltageDrop, type VoltageDropInput } from "./cable";
import { roundTo } from "./loads";
import { trippingFactor, type ProtectionRules, type ProtectiveDeviceType } from "./protection";
import { assertPositive } from "./validate";

/**
 * Circuit card (כרטיס מעגל) checks of the final-project course.
 *
 * Calculation convention of the course (decided 22.12.2026): voltage drop is calculated with the
 * conductor resistance at the insulation's maximum temperature (70°C PVC, 90°C XLPE) and with the
 * line reactance. The short textbook formula is shown beside it for comparison only.
 */

/** Maximum voltage drop from the consumer's terminals to any point of use (%): מעגלים סופיים, תקנה 2(ה). */
export const MAX_VOLTAGE_DROP_PERCENT = 3;

/** Voltage drop by the course convention: resistance at the insulation's temperature rating, with reactance. */
export function voltageDropByConvention(
  input: Omit<VoltageDropInput, "conductorTemperature"> & { insulation: 70 | 90 },
) {
  const { insulation, ...rest } = input;
  return voltageDrop({ ...rest, conductorTemperature: insulation });
}

/** Conductivity at 20°C used by the short formula, in m/(Ω·mm²). */
export const CONDUCTIVITY_20C: Record<ConductorMaterial, number> = { copper: 56, aluminium: 35 };

export interface ShortVoltageDropInput {
  phases: Phases;
  /** Line-to-line voltage for three-phase, phase voltage for single-phase (V). */
  voltage: number;
  current: number;
  /** One-way length (m). */
  length: number;
  /** Cross-section (mm²). */
  section: number;
  material?: ConductorMaterial;
  powerFactor?: number;
}

/**
 * The short formula ΔU = k · I · L · cos φ / (γ · S), with k = √3 (three-phase) or 2 (single-phase):
 * no reactance and the conductivity at 20°C. It gives a smaller drop than the course convention.
 */
export function voltageDropShort(input: ShortVoltageDropInput) {
  const { phases, voltage, current, length, section, material = "copper", powerFactor = 1 } = input;
  assertPositive(voltage, "voltage");
  assertPositive(length, "length");
  assertPositive(section, "section");
  if (current < 0) throw new Error("current must not be negative");
  if (powerFactor < 0 || powerFactor > 1) throw new Error("powerFactor must be between 0 and 1");
  const k = phases === 3 ? Math.sqrt(3) : 2;
  const volts = (k * current * length * powerFactor) / (CONDUCTIVITY_20C[material] * section);
  return { volts, percent: (volts / voltage) * 100 };
}

/**
 * Verdict of a voltage-drop check with three states:
 * - "ok": within the share the designer allotted to this part of the path;
 * - "over-budget": above the designer's own allotment but within the regulation's limit;
 * - "over-limit": this part alone already exceeds the regulation's limit.
 */
export type DropVerdict = "ok" | "over-budget" | "over-limit";

export function dropVerdict(percent: number, budgetPercent: number, limitPercent = MAX_VOLTAGE_DROP_PERCENT): DropVerdict {
  assertPositive(budgetPercent, "budgetPercent");
  assertPositive(limitPercent, "limitPercent");
  if (percent > limitPercent + 1e-9) return "over-limit";
  if (percent > budgetPercent + 1e-9) return "over-budget";
  return "ok";
}

/**
 * Voltage drop along a path (feeders and final circuit), in percent: each segment is rounded first
 * (default 0.01%) and the rounded values are summed, so a sum made by hand from the printed
 * segments matches.
 */
export function pathVoltageDrop(segmentPercents: readonly number[], decimals = 2): number {
  return roundTo(segmentPercents.reduce((sum, p) => sum + roundTo(p, decimals), 0), decimals);
}

export interface OverloadCheckInput {
  /** Design (working) current Ib (A). */
  designCurrent: number;
  /** Rated current or setting of the protective device In (A). */
  ratedCurrent: number;
  /** Corrected continuous current-carrying capacity of the conductor I'z (A). */
  correctedAmpacity: number;
  device: ProtectiveDeviceType;
  rules?: ProtectionRules;
}

export interface OverloadCheck {
  /** Ib ≤ In. */
  designWithinRated: boolean;
  /** In ≤ I'z. */
  ratedWithinAmpacity: boolean;
  /** Conventional tripping current I2 = k · In (A); null when the rules define no factor for this device. */
  trippingCurrent: number | null;
  /** 1.45 · I'z (A). */
  trippingLimit: number;
  /** I2 ≤ 1.45 · I'z. False when I2 is not defined. */
  trippingWithinLimit: boolean;
  /** All three conditions of regulation 6(א) hold. */
  ok: boolean;
}

/** The overload-protection conditions Ib ≤ In ≤ I'z and I2 ≤ 1.45 · I'z for a chosen device and conductor. */
export function overloadCheck(input: OverloadCheckInput): OverloadCheck {
  const { designCurrent, ratedCurrent, correctedAmpacity, device, rules = "il" } = input;
  assertPositive(ratedCurrent, "ratedCurrent");
  assertPositive(correctedAmpacity, "correctedAmpacity");
  if (designCurrent < 0) throw new Error("designCurrent must not be negative");
  const k = trippingFactor(device, ratedCurrent, rules);
  const trippingCurrent = k === null ? null : k * ratedCurrent;
  const trippingLimit = 1.45 * correctedAmpacity;
  const designWithinRated = designCurrent <= ratedCurrent + 1e-9;
  const ratedWithinAmpacity = ratedCurrent <= correctedAmpacity + 1e-9;
  const trippingWithinLimit = trippingCurrent !== null && trippingCurrent <= trippingLimit + 1e-9;
  return {
    designWithinRated,
    ratedWithinAmpacity,
    trippingCurrent,
    trippingLimit,
    trippingWithinLimit,
    ok: designWithinRated && ratedWithinAmpacity && trippingWithinLimit,
  };
}

/**
 * Largest protective-device rating (A) allowed for the small sections of 70°C insulation, regulation 6(ו):
 * 1.5 mm² → 10 A, 2.5 mm² → 16 A. Null for every other conductor.
 */
export function smallSectionDeviceLimit(insulation: 70 | 90, section: number): number | null {
  if (insulation !== 70) return null;
  if (section === 1.5) return 10;
  if (section === 2.5) return 16;
  return null;
}
