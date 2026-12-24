import {
  ilGroupingFactor,
  ilMethod,
  ilRatings,
  ilSoilFactor,
  ilTemperatureFactor,
  loadRow,
  MAX_VOLTAGE_DROP_PERCENT,
  overloadCheck,
  resistivityAt,
  roundTo,
  smallSectionDeviceLimit,
  summarizeLoads,
  trippingFactor,
  voltageDrop,
  voltageDropByConvention,
  voltageDropShort,
  type DropVerdict,
  type IlInstallationMethod,
  type OverloadCheck,
} from "@electricademy/calc";
import { MAIN_BOARD_ID, panelLoads, type ProjectCircuit, type ProjectFileData } from "./projectFile";

/**
 * Everything the circuit card shows for one circuit, computed from the learner's choices.
 * Pure, so the card, the project-file pages and the tests share one calculation.
 * The card fills in stages, so each stage has its own function: the cable's ampacity needs no
 * currents, the loading check needs no length, and the path total needs the segments before it.
 * Every comparison is made on unrounded values; rounding is for display only.
 */

/** What the learner chooses; the saved card adds the reasoning and the bookkeeping fields. */
export type CircuitChoices = Omit<ProjectCircuit, "id" | "name" | "sourcePanel" | "reason" | "loadsRevision" | "savedAt">;

/** Line reactance used by the course convention (Ω/km). */
export const LINE_REACTANCE_PER_KM = 0.08;

const EPS = 1e-9;

export type AmpacityInput = Pick<CircuitChoices, "phases" | "material" | "insulation" | "method" | "ambientC" | "grouping" | "soilResistivity" | "section">;

export interface Ampacity {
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
  /** I'z = Iz · factors, rounded to 0.1 A for display; null when Iz is not tabulated. */
  correctedAmpacity: number | null;
  /** I'z before rounding; the checks use this one. */
  correctedRaw: number | null;
}

export function evaluateAmpacity(c: AmpacityInput): Ampacity {
  const method = ilMethod(c.method);
  const tabulatedAmpacity = ilRatings(c.insulation, method.table, c.material, c.phases).find(([s]) => s === c.section)?.[1] ?? null;
  const temperatureFactor = ilTemperatureFactor(method.medium, c.insulation, c.ambientC);
  const groupingFactor = c.grouping ? ilGroupingFactor(c.grouping) : 1;
  const soilFactor = method.grouping === "buried-direct" && c.soilResistivity !== null ? ilSoilFactor(c.soilResistivity) : 1;
  const correctedRaw = tabulatedAmpacity === null ? null : tabulatedAmpacity * temperatureFactor * groupingFactor * soilFactor;
  return {
    method,
    tableLabel: `${c.insulation}.${method.table}`,
    tabulatedAmpacity,
    temperatureTable: method.medium === "ground" ? 2 : 1,
    temperatureFactor,
    groupingFactor,
    soilFactor,
    correctedAmpacity: correctedRaw === null ? null : roundTo(correctedRaw, 1),
    correctedRaw,
  };
}

/** "incomplete": every condition that could be checked holds, but regulation 6(א) gives no I2 for this device. */
export type LoadingState = "ok" | "fail" | "incomplete";

export interface Loading {
  overload: OverloadCheck;
  trippingFactor: number | null;
  /** Largest device rating regulation 6(ו) allows for this conductor (A); null when the rule does not apply. */
  smallSectionLimit: number | null;
  state: LoadingState;
}

export function evaluateLoading(c: Pick<CircuitChoices, "designCurrent" | "ratedCurrent" | "device" | "insulation" | "section">, correctedRaw: number): Loading {
  const overload = overloadCheck({ designCurrent: c.designCurrent, ratedCurrent: c.ratedCurrent, correctedAmpacity: correctedRaw, device: c.device });
  const smallSectionLimit = smallSectionDeviceLimit(c.insulation, c.section);
  const smallOk = smallSectionLimit === null || c.ratedCurrent <= smallSectionLimit;
  const basicOk = overload.designWithinRated && overload.ratedWithinAmpacity && smallOk;
  const state: LoadingState = !basicOk ? "fail" : overload.trippingCurrent === null ? "incomplete" : overload.trippingWithinLimit ? "ok" : "fail";
  return { overload, trippingFactor: trippingFactor(c.device, c.ratedCurrent, "il"), smallSectionLimit, state };
}

export type DropInput = Pick<CircuitChoices, "phases" | "designCurrent" | "lengthM" | "section" | "material" | "powerFactor" | "insulation">;

export interface Drop {
  /** Conductor resistance at the insulation's temperature rating (Ω/km), rounded to 0.0001. */
  resistancePerKm: number;
  /** Voltage drop by the course convention, rounded to 0.01 V. */
  volts: number;
  /** The same to 0.001 V, for showing how the percent was reached. */
  volts3: number;
  /** Rounded to 0.01%, taken from the unrounded volts. */
  percent: number;
  rawPercent: number;
  /** The short formula (conductivity 56, no reactance), for comparison only (0.01%). */
  shortPercent: number;
  /** With the resistance at 20°C, to recognise a learner's own calculation (0.01%). */
  coldPercent: number;
}

export function evaluateDrop(c: DropInput): Drop {
  const common = { phases: c.phases, voltage: c.phases === 3 ? 400 : 230, current: c.designCurrent, length: c.lengthM, section: c.section, material: c.material, powerFactor: c.powerFactor };
  const raw = voltageDropByConvention({ ...common, insulation: c.insulation, reactancePerKm: LINE_REACTANCE_PER_KM });
  return {
    resistancePerKm: roundTo((resistivityAt(c.material, c.insulation) / c.section) * 1000, 4),
    volts: roundTo(raw.volts, 2),
    volts3: roundTo(raw.volts, 3),
    percent: roundTo(raw.percent, 2),
    rawPercent: raw.percent,
    shortPercent: roundTo(voltageDropShort(common).percent, 2),
    coldPercent: roundTo(voltageDrop({ ...common, conductorTemperature: 20, reactancePerKm: LINE_REACTANCE_PER_KM }).percent, 2),
  };
}

export interface PathCheck {
  /** "over-limit": the path up to the end of this segment is above 3%. "over-budget": the segment is above its own allotment. */
  verdict: DropVerdict;
  withinBudget: boolean;
  withinLimit: boolean;
  /** Drop from the point the 3% is counted from up to the end of this segment (0.01%). */
  pathPercent: number;
  pathRaw: number;
  /** What is left of the 3% for the segments after this one (0.01%). */
  remainingPercent: number;
}

/**
 * The drop accumulated before a segment (%). `raw` is what the checks use. `shown` is the sum of the
 * earlier segments as they are displayed, each rounded to 0.01, so that the path total a learner adds
 * up from the cards is the total the card shows.
 */
export interface Upstream {
  raw: number;
  shown: number;
}

export function checkPath(rawPercent: number, budgetPercent: number, upstream: Upstream): PathCheck {
  const pathRaw = upstream.raw + rawPercent;
  const withinLimit = pathRaw <= MAX_VOLTAGE_DROP_PERCENT + EPS;
  const withinBudget = rawPercent <= budgetPercent + EPS;
  const pathPercent = roundTo(upstream.shown + roundTo(rawPercent, 2), 2);
  return {
    verdict: !withinLimit ? "over-limit" : !withinBudget ? "over-budget" : "ok",
    withinBudget,
    withinLimit,
    pathPercent,
    pathRaw,
    remainingPercent: roundTo(MAX_VOLTAGE_DROP_PERCENT - pathPercent, 2),
  };
}

export interface CircuitEvaluation extends Ampacity, PathCheck {
  overload: OverloadCheck | null;
  trippingFactor: number | null;
  smallSectionLimit: number | null;
  /** null when Iz is not tabulated, so nothing could be checked. */
  loadingState: LoadingState | null;
  loadingOk: boolean;
  resistancePerKm: number;
  drop: { volts: number; percent: number };
  dropVolts3: number;
  rawPercent: number;
  shortPercent: number;
  upstreamPercent: number;
}

/** The whole card at once. `upstream` replaces the typed value when the earlier segment has a saved card. */
export function evaluateCircuit(c: CircuitChoices, upstream: Upstream = { raw: c.upstreamPercent, shown: c.upstreamPercent }): CircuitEvaluation {
  const ampacity = evaluateAmpacity(c);
  const loading = ampacity.correctedRaw === null ? null : evaluateLoading(c, ampacity.correctedRaw);
  const drop = evaluateDrop(c);
  return {
    ...ampacity,
    ...checkPath(drop.rawPercent, c.dropBudgetPercent, upstream),
    overload: loading?.overload ?? null,
    trippingFactor: loading?.trippingFactor ?? trippingFactor(c.device, c.ratedCurrent, "il"),
    smallSectionLimit: loading?.smallSectionLimit ?? smallSectionDeviceLimit(c.insulation, c.section),
    loadingState: loading?.state ?? null,
    loadingOk: loading?.state === "ok",
    resistancePerKm: drop.resistancePerKm,
    drop: { volts: drop.volts, percent: drop.percent },
    dropVolts3: drop.volts3,
    rawPercent: drop.rawPercent,
    shortPercent: drop.shortPercent,
    upstreamPercent: roundTo(upstream.shown, 2),
  };
}

/** Runs a stage, and gives null instead of throwing when a choice is outside the regulations' tables. */
export function attempt<T>(run: () => T): T | null {
  try {
    return run();
  } catch {
    return null;
  }
}

type PathLink = Pick<ProjectCircuit, "upstreamId" | "upstreamPercent">;

/**
 * The voltage drop accumulated before a segment: the path total of the saved card it names as the segment
 * before it, or the value the learner typed. `selfId` guards against a card naming itself through a loop;
 * a missing or unreadable earlier card counts as the typed value.
 */
export function upstreamDrop(file: Pick<ProjectFileData, "circuits">, c: PathLink, selfId?: string): Upstream {
  const seen = new Set<string>(selfId ? [selfId] : []);
  const walk = (link: PathLink): Upstream => {
    const earlier = link.upstreamId ? file.circuits[link.upstreamId] : undefined;
    const typed = { raw: link.upstreamPercent, shown: link.upstreamPercent };
    if (!earlier || seen.has(earlier.id)) return typed;
    seen.add(earlier.id);
    const drop = attempt(() => evaluateDrop(earlier));
    if (drop === null) return typed;
    const before = walk(earlier);
    return { raw: before.raw + drop.rawPercent, shown: roundTo(before.shown + drop.percent, 2) };
  };
  return walk(c);
}

/** A saved card with its path total, as the project-file pages show it; null when it cannot be computed. */
export function evaluateSaved(file: Pick<ProjectFileData, "circuits">, c: ProjectCircuit): CircuitEvaluation | null {
  return attempt(() => evaluateCircuit(c, upstreamDrop(file, c, c.id)));
}

/**
 * Demand current and power factor of a feeder, from the learner's load table. A panel's feeder carries its
 * own rows and those of its sub-panels. The main board's entry stands for the main feeder: the whole
 * installation, after the simultaneity factor. Null when there are no valid rows.
 */
export function panelDemand(file: Pick<ProjectFileData, "panels" | "loads" | "simultaneity">, panelId: string): { current: number; powerFactor: number } | null {
  const isMain = panelId === MAIN_BOARD_ID;
  const rows = (isMain ? file.loads : panelLoads(file, panelId, true)).flatMap((l) => attempt(() => loadRow(l)) ?? []);
  if (rows.length === 0) return null;
  const sum = summarizeLoads(rows, isMain ? { simultaneity: file.simultaneity } : {});
  if (!(sum.current > 0)) return null;
  return { current: roundTo(sum.current, 0), powerFactor: roundTo(sum.powerFactor, 2) };
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.02, 0.015 * Math.abs(b));

/** What a wrong voltage-drop result most likely missed; null when it matches none of the usual slips. */
export function diagnoseDropGuess(guess: number, c: DropInput, d: Drop): string | null {
  const voltage = c.phases === 3 ? 400 : 230;
  if (near(guess, d.shortPercent)) return "נראה שחישבתם בנוסחה המקוצרת, עם מוליכות של 56 ובלי היגב.";
  if (near(guess, d.coldPercent)) return "נראה שחישבתם בהתנגדות ב-20°C. בקורס מחשבים בטמפרטורה המרבית של הבידוד.";
  if (near(guess, d.volts3)) return `זה מפל המתח בוולטים. חלקו ב-${voltage} והכפילו ב-100.`;
  if (c.phases === 3 && near(guess, d.rawPercent / Math.sqrt(3))) return "נראה שחסר √3.";
  if (c.phases === 3 && near(guess, (d.rawPercent * 2) / Math.sqrt(3))) return "נראה שהכפלתם ב-2 במקום ב-√3. זה מעגל תלת־מופעי.";
  if (near(guess, d.rawPercent * 1000) || near(guess, d.rawPercent / 1000)) return "בדקו את היחידות של האורך: ההתנגדות וההיגב נתונים לקילומטר.";
  return null;
}

/** The same for the rated current of one unit in the load table. */
export function diagnoseCurrentGuess(guess: number, load: { quantity: number; efficiency: number; powerFactor: number; phases: 1 | 3 }, unitCurrent: number): string | null {
  if (load.efficiency < 1 && near(guess, unitCurrent * load.efficiency)) return "נראה ששכחתם את הנצילות: ההספק שעל הלוחית הוא ההספק על הציר.";
  if (load.powerFactor < 1 && near(guess, unitCurrent * load.powerFactor)) return "נראה ששכחתם לחלק ב-cos φ.";
  if (load.phases === 3 && near(guess, unitCurrent * Math.sqrt(3))) return "נראה שחסר √3 במכנה. זה צרכן תלת־מופעי.";
  if (load.phases === 1 && near(guess, unitCurrent / Math.sqrt(3))) return "בצרכן חד־מופעי אין √3 במכנה, והמתח הוא 0.23 kV.";
  if (load.quantity > 1 && near(guess, unitCurrent * load.quantity)) return "זה הזרם של כל היחידות יחד. כאן מחשבים יחידה אחת.";
  if (near(guess, unitCurrent / 1000) || near(guess, unitCurrent * 1000)) return "בדקו את היחידות: ההספק ב-kW והמתח ב-kV.";
  return null;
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
  upstreamId: null,
  upstreamPercent: 0,
};
