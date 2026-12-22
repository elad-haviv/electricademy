import {
  dropVerdict,
  ilGroupingFactor,
  ilMethod,
  ilRatings,
  ilSoilFactor,
  ilTemperatureFactor,
  MAX_VOLTAGE_DROP_PERCENT,
  overloadCheck,
  resistivityAt,
  roundTo,
  smallSectionDeviceLimit,
  summarizeLoads,
  loadRow,
  trippingFactor,
  voltageDropByConvention,
  voltageDropShort,
  type DropVerdict,
  type IlInstallationMethod,
  type OverloadCheck,
} from "@electricademy/calc";
import type { ProjectCircuit, ProjectFileData } from "./projectFile";

/**
 * Everything the circuit card shows for one circuit, computed from the learner's choices.
 * Pure, so the card, the project-file page and the tests share one calculation.
 */

/** What the learner chooses; the saved card adds the reasoning and the bookkeeping fields. */
export type CircuitChoices = Omit<ProjectCircuit, "id" | "name" | "sourcePanel" | "reason" | "loadsRevision" | "savedAt">;

/** Line reactance used by the course convention (Ω/km). */
export const LINE_REACTANCE_PER_KM = 0.08;

export interface CircuitEvaluation {
  method: IlInstallationMethod;
  /** Number of the Iz table in the second schedule, e.g. "90.6". */
  tableLabel: string;
  /** Tabulated continuous current Iz (A); null when the table has no value for this section and material. */
  tabulatedAmpacity: number | null;
  /** Number of the temperature-factor table in the first schedule: 1 (air) or 2 (ground). */
  temperatureTable: 1 | 2;
  temperatureFactor: number;
  groupingFactor: number;
  soilFactor: number;
  /** I'z = Iz · factors, rounded to 0.1 A; null when Iz is not tabulated. */
  correctedAmpacity: number | null;
  trippingFactor: number | null;
  overload: OverloadCheck | null;
  /** Largest device rating regulation 6(ו) allows for this conductor (A); null when the rule does not apply. */
  smallSectionLimit: number | null;
  /** Every loading condition holds, including regulation 6(ו) where it applies. */
  loadingOk: boolean;
  /** Conductor resistance at the insulation's temperature rating (Ω/km), rounded to 0.0001. */
  resistancePerKm: number;
  /** Voltage drop by the course convention, rounded to 0.01 V and 0.01%. The percent is taken from the unrounded volts. */
  drop: { volts: number; percent: number };
  /** The same drop to 0.001 V, for showing how the percent was reached. */
  dropVolts3: number;
  /** The short formula, for comparison only (0.01%). */
  shortPercent: number;
  verdict: DropVerdict;
  /** What is left of the regulation's 3% for the rest of the path (0.01%). */
  remainingPercent: number;
}

export function evaluateCircuit(c: CircuitChoices): CircuitEvaluation {
  const method = ilMethod(c.method);
  const voltage = c.phases === 3 ? 400 : 230;
  const tabulatedAmpacity = ilRatings(c.insulation, method.table, c.material, c.phases).find(([s]) => s === c.section)?.[1] ?? null;
  const temperatureFactor = ilTemperatureFactor(method.medium, c.insulation, c.ambientC);
  const groupingFactor = c.grouping ? ilGroupingFactor(c.grouping) : 1;
  const soilFactor = method.grouping === "buried-direct" && c.soilResistivity !== null ? ilSoilFactor(c.soilResistivity) : 1;
  const correctedAmpacity = tabulatedAmpacity === null ? null : roundTo(tabulatedAmpacity * temperatureFactor * groupingFactor * soilFactor, 1);
  const overload =
    correctedAmpacity === null
      ? null
      : overloadCheck({ designCurrent: c.designCurrent, ratedCurrent: c.ratedCurrent, correctedAmpacity, device: c.device });

  const smallSectionLimit = smallSectionDeviceLimit(c.insulation, c.section);
  const loadingOk = overload !== null && overload.ok && (smallSectionLimit === null || c.ratedCurrent <= smallSectionLimit);

  const common = { phases: c.phases, voltage, current: c.designCurrent, length: c.lengthM, section: c.section, material: c.material, powerFactor: c.powerFactor };
  const raw = voltageDropByConvention({ ...common, insulation: c.insulation, reactancePerKm: LINE_REACTANCE_PER_KM });
  const drop = { volts: roundTo(raw.volts, 2), percent: roundTo(raw.percent, 2) };

  return {
    method,
    tableLabel: `${c.insulation}.${method.table}`,
    tabulatedAmpacity,
    temperatureTable: method.medium === "ground" ? 2 : 1,
    temperatureFactor,
    groupingFactor,
    soilFactor,
    correctedAmpacity,
    trippingFactor: trippingFactor(c.device, c.ratedCurrent, "il"),
    overload,
    smallSectionLimit,
    loadingOk,
    resistancePerKm: roundTo((resistivityAt(c.material, c.insulation) / c.section) * 1000, 4),
    drop,
    dropVolts3: roundTo(raw.volts, 3),
    shortPercent: roundTo(voltageDropShort(common).percent, 2),
    verdict: dropVerdict(drop.percent, c.dropBudgetPercent),
    remainingPercent: roundTo(MAX_VOLTAGE_DROP_PERCENT - drop.percent, 2),
  };
}

/** Like `evaluateCircuit`, but a choice outside the tables gives a message instead of throwing. */
export function tryEvaluateCircuit(c: CircuitChoices): { ok: true; result: CircuitEvaluation } | { ok: false; message: string } {
  try {
    return { ok: true, result: evaluateCircuit(c) };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Demand current and power factor of one panel of the learner's load table; null when the panel has no valid rows. */
export function panelDemand(file: Pick<ProjectFileData, "loads">, panelId: string): { current: number; powerFactor: number } | null {
  const rows = file.loads
    .filter((l) => l.panel === panelId)
    .flatMap((l) => {
      try {
        return [loadRow(l)];
      } catch {
        return [];
      }
    });
  if (rows.length === 0) return null;
  const sum = summarizeLoads(rows);
  if (!(sum.current > 0)) return null;
  return { current: roundTo(sum.current, 0), powerFactor: roundTo(sum.powerFactor, 2) };
}

/** The example facility's feeder W7 (to panel ל-7, the pump house) with the section chosen for loading only. */
export const EXAMPLE_FEEDER_W7: CircuitChoices = {
  phases: 3,
  designCurrent: 57,
  ratedCurrent: 80,
  device: "adjustable",
  material: "copper",
  insulation: 90,
  method: "ל",
  ambientC: 30,
  grouping: null,
  soilResistivity: null,
  section: 25,
  lengthM: 180,
  powerFactor: 0.85,
  dropBudgetPercent: 2,
};
