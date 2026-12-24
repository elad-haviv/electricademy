import { z } from "zod";
import { FOOD_PLANT, FOOD_PLANT_LOADS, FOOD_PLANT_PANELS } from "@electricademy/calc";
import { sheetSchema } from "./projectSheets";

/**
 * The learner's project file (תיק הפרויקט) of the final-project course: what they enter and save while
 * working through the units. Shared by the server (validation, storage) and the client (forms).
 * Stored as JSON in the `project_file` table, one file per user.
 */

export const PROJECT_COURSE = "final-project";

/** Bumped when the stored shape changes in a way old files must be migrated from. */
export const PROJECT_FILE_VERSION = 1;

export const LOAD_KINDS = ["motor", "vfd", "electric"] as const;
export const LOAD_KIND_LABELS: Record<(typeof LOAD_KINDS)[number], string> = {
  motor: "מנוע",
  vfd: "מנוע עם משנה תדר",
  electric: "צרכן שאינו מנוע",
};

const fraction = (message: string) => z.number({ message }).gt(0, message).max(1, message);

export const loadSchema = z.object({
  id: z.string().min(1).max(16),
  panel: z.string().min(1).max(16),
  name: z.string().trim().min(1, "כתבו את שם הצרכן").max(80, "השם ארוך מדי"),
  kind: z.enum(LOAD_KINDS),
  quantity: z.number({ message: "הכמות צריכה להיות מספר שלם, 1 לפחות" }).int("הכמות צריכה להיות מספר שלם").min(1, "הכמות צריכה להיות 1 לפחות").max(999),
  ratedPowerKw: z.number({ message: "ההספק צריך להיות גדול מאפס" }).positive("ההספק צריך להיות גדול מאפס").max(10_000),
  efficiency: fraction("הנצילות צריכה להיות בין 0 ל-1, למשל 0.945"),
  powerFactor: fraction("הערך צריך להיות בין 0 ל-1"),
  demandFactor: z.number({ message: "מקדם הביקוש צריך להיות בין 0 ל-1" }).min(0, "מקדם הביקוש צריך להיות בין 0 ל-1").max(1, "מקדם הביקוש צריך להיות בין 0 ל-1"),
  phases: z.union([z.literal(1), z.literal(3)]),
  /** Starting method; filled in unit 3, not asked for in the load table. */
  start: z.string().max(30).nullable().default(null),
  /** Why this demand factor: how the consumer works. Goes into the project book beside the row. */
  note: z.string().trim().max(200, "הנימוק ארוך מדי").default(""),
});
export type ProjectLoad = z.infer<typeof loadSchema>;

const typed = (max: number) => z.string().max(max).default("");
/** A row the learner has not finished, as typed. With the id of a row in `loads`, it is that row being retyped. */
export const draftSchema = z.object({
  id: z.string().min(1).max(16),
  panel: z.string().min(1).max(16),
  name: typed(80),
  kind: z.enum(LOAD_KINDS),
  quantity: typed(40),
  ratedPowerKw: typed(40),
  efficiency: typed(40),
  powerFactor: typed(40),
  demandFactor: typed(40),
  phases: z.union([z.literal(1), z.literal(3)]),
  note: typed(200),
});
export type ProjectDraft = z.infer<typeof draftSchema>;

export const MAIN_BOARD_ID = "MDB";

export const panelSchema = z.object({
  id: z.string().min(1).max(16),
  name: z.string().trim().min(1, "כתבו את שם הלוח").max(60, "השם ארוך מדי"),
  /** The panel this one is fed from when it is a sub-panel; null when it is fed from the main board. */
  fedFrom: z.string().max(16).nullable().default(null),
});
export type ProjectPanel = z.infer<typeof panelSchema>;

export const DEVICE_TYPES = ["adjustable", "mcb", "fuse"] as const;

/** A saved circuit card (unit 7). The pilot holds the loading and voltage-drop checks. */
export const circuitSchema = z.object({
  id: z.string().min(1).max(24),
  name: z.string().trim().min(1, "כתבו את שם המעגל").max(80, "השם ארוך מדי"),
  /** The panel of the load table this feeder supplies, when the design current was taken from it. */
  sourcePanel: z.string().max(16).nullable(),
  phases: z.union([z.literal(1), z.literal(3)]),
  designCurrent: z.number({ message: "זרם העבודה צריך להיות גדול מאפס" }).positive("זרם העבודה צריך להיות גדול מאפס").max(6300),
  ratedCurrent: z.number({ message: "הזרם הנקוב של המבטח צריך להיות גדול מאפס" }).positive("הזרם הנקוב של המבטח צריך להיות גדול מאפס").max(6300),
  device: z.enum(DEVICE_TYPES),
  material: z.enum(["copper", "aluminium"]),
  insulation: z.union([z.literal(70), z.literal(90)]),
  /** Installation method id of the regulations' third schedule, e.g. "ל". */
  method: z.string().min(1).max(8),
  /** Ambient temperature (°C): air, or ground for buried methods. */
  ambientC: z.number().min(10).max(80),
  /** Grouping with other circuits; null for a circuit installed alone. */
  grouping: z.object({ arrangement: z.string().max(8), circuits: z.number().int().min(1).max(20), spacing: z.number().int().min(0).max(4) }).nullable(),
  /** Soil thermal resistivity (K·m/W); only for cables buried directly (method ל״א). */
  soilResistivity: z.number().min(1).max(3).nullable(),
  section: z.number().positive(),
  lengthM: z.number({ message: "האורך צריך להיות גדול מאפס" }).positive("האורך צריך להיות גדול מאפס").max(5000),
  powerFactor: fraction("הערך צריך להיות בין 0 ל-1"),
  /** The share of the voltage drop the learner allots to this part of the path (%); their own design decision. */
  dropBudgetPercent: z.number({ message: "המפל המותר צריך להיות גדול מאפס" }).positive("המפל המותר צריך להיות גדול מאפס").max(3, "המפל המותר אינו יכול לעלות על 3%"),
  /** The saved card of the segment before this one on the path; its path total is added to this segment's drop. */
  upstreamId: z.string().max(24).nullable().default(null),
  /** Voltage drop accumulated before this segment (%), typed by the learner when the earlier segment has no card. */
  upstreamPercent: z.number({ message: "המפל שנצבר צריך להיות מספר בין 0 ל-3" }).min(0, "המפל שנצבר אינו יכול להיות שלילי").max(3, "המפל שנצבר אינו יכול לעלות על 3%").default(0),
  /** Why this section and device were chosen; goes into the project book. */
  reason: z.string().trim().min(10, "כתבו במשפט או שניים למה בחרתם כך").max(600, "הנימוק ארוך מדי"),
  /** `loadsRevision` of the file when the card was saved; a later change to the load table marks it for re-checking. */
  loadsRevision: z.number().int().min(0),
  savedAt: z.string(),
});
export type ProjectCircuit = z.infer<typeof circuitSchema>;

export const projectFileSchema = z.object({
  version: z.literal(PROJECT_FILE_VERSION),
  panels: z.array(panelSchema).min(1).max(40),
  loads: z.array(loadSchema).max(400),
  /** Unfinished rows of the load table; no calculation reads them. */
  drafts: z.array(draftSchema).max(400).default([]),
  /** Simultaneity factor between the panels, applied to the installation's totals; the learner's own estimate. */
  simultaneity: fraction("מקדם הבו-זמניות צריך להיות בין 0 ל-1"),
  /** Why this simultaneity factor; goes into the project book. */
  simultaneityNote: z.string().trim().max(300, "הנימוק ארוך מדי").default(""),
  /** Bumped when a saved change to the load table can change a circuit's current; see `electricalChange`. */
  loadsRevision: z.number().int().min(0),
  circuits: z.record(z.string(), circuitSchema),
  /** The worksheets of the units after the load table, by sheet id; see `sheetDefs`. */
  sheets: z.record(z.string(), sheetSchema).default({}),
});
export type ProjectFileData = z.infer<typeof projectFileSchema>;

export const MAIN_BOARD_NAME = "מעגלים ישירים מהלוח הראשי";

export function emptyProjectFile(): ProjectFileData {
  return {
    version: PROJECT_FILE_VERSION,
    panels: [{ id: MAIN_BOARD_ID, name: MAIN_BOARD_NAME, fedFrom: null }],
    loads: [],
    drafts: [],
    simultaneity: 1,
    simultaneityNote: "",
    loadsRevision: 0,
    circuits: {},
    sheets: {},
  };
}

/** A file as the client holds it: the data and the stored revision it was read at (0 = never saved). */
export interface ProjectFileState {
  data: ProjectFileData;
  revision: number;
}

/** Next free row id in a panel: "<panel>-01", "<panel>-02", … */
export function nextLoadId(panel: string, loads: readonly Pick<ProjectLoad, "id">[]): string {
  const prefix = panel === MAIN_BOARD_ID ? "0" : panel;
  const used = new Set(loads.map((l) => l.id));
  for (let n = 1; n < 1000; n++) {
    const id = `${prefix}-${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
  throw new Error("Too many rows in one panel");
}

/** Next free panel id: "1", "2", … */
export function nextPanelId(panels: readonly Pick<ProjectPanel, "id">[]): string {
  const used = new Set(panels.map((p) => p.id));
  for (let n = 1; n < 100; n++) if (!used.has(String(n))) return String(n);
  throw new Error("Too many panels");
}

type PanelLink = Pick<ProjectPanel, "id" | "fedFrom">;

/** The panels fed, directly or through other sub-panels, from `id` (not including `id` itself). */
export function subPanelIds(panels: readonly PanelLink[], id: string): string[] {
  const out: string[] = [];
  const visit = (parent: string) => {
    for (const p of panels) {
      if (p.fedFrom === parent && p.id !== id && !out.includes(p.id)) {
        out.push(p.id);
        visit(p.id);
      }
    }
  };
  visit(id);
  return out;
}

/** May `panelId` be fed from `candidate`? Not from itself, not from the main board's row, and not from one of its own sub-panels. */
export function canFeedFrom(panels: readonly PanelLink[], panelId: string, candidate: string): boolean {
  if (candidate === panelId || candidate === MAIN_BOARD_ID || panelId === MAIN_BOARD_ID) return false;
  if (!panels.some((p) => p.id === candidate)) return false;
  return !subPanelIds(panels, panelId).includes(candidate);
}

/** Every `fedFrom` names another existing panel and no panel feeds itself through a loop. */
export function panelLinksValid(panels: readonly PanelLink[]): boolean {
  const ids = new Set(panels.map((p) => p.id));
  for (const p of panels) {
    if (p.fedFrom === null) continue;
    if (p.id === MAIN_BOARD_ID || p.fedFrom === MAIN_BOARD_ID || p.fedFrom === p.id || !ids.has(p.fedFrom)) return false;
    const seen = new Set([p.id]);
    for (let at: string | null = p.fedFrom; at !== null; at = panels.find((x) => x.id === at)?.fedFrom ?? null) {
      if (seen.has(at)) return false;
      seen.add(at);
    }
  }
  return true;
}

/**
 * The rows a panel's feeder carries: its own rows and, with `withSubPanels`, the rows of every panel fed
 * from it. The main board's entry holds only the circuits that leave the main board directly.
 */
export function panelLoads(file: Pick<ProjectFileData, "panels" | "loads">, panelId: string, withSubPanels: boolean): ProjectLoad[] {
  const ids = new Set([panelId, ...(withSubPanels ? subPanelIds(file.panels, panelId) : [])]);
  return file.loads.filter((l) => ids.has(l.panel));
}

/** What the circuit cards depend on in the load table: electrical values, which panel a row is in and who feeds whom. Names and reasons are not. */
function electricalKey(file: Pick<ProjectFileData, "panels" | "loads" | "simultaneity">): string {
  return JSON.stringify([
    file.simultaneity,
    file.panels.map((p) => [p.id, p.fedFrom]).sort(),
    file.loads.map((l) => [l.id, l.panel, l.quantity, l.ratedPowerKw, l.efficiency, l.powerFactor, l.demandFactor, l.phases]).sort(),
  ]);
}

export function electricalChange(before: ProjectFileData, after: ProjectFileData): boolean {
  return electricalKey(before) !== electricalKey(after);
}

/** A saved circuit card must be re-checked when the load table changed after it was saved. */
export function isCircuitStale(file: Pick<ProjectFileData, "loadsRevision">, circuit: Pick<ProjectCircuit, "loadsRevision">): boolean {
  return circuit.loadsRevision < file.loadsRevision;
}

/**
 * The example facility in the project file's shape, for the sandbox: the learner can open and change it
 * to see how the table behaves, but it is never saved to their file or exported to their book.
 */
export function exampleProjectFile(): ProjectFileData {
  return {
    version: PROJECT_FILE_VERSION,
    panels: FOOD_PLANT_PANELS.map((p) => ({ id: p.id, name: p.name, fedFrom: p.fedFrom.startsWith(MAIN_BOARD_ID) ? null : p.fedFrom })),
    loads: FOOD_PLANT_LOADS.map((l) => ({
      id: l.id,
      panel: l.panel,
      name: l.name,
      kind: l.kind,
      quantity: l.quantity,
      ratedPowerKw: l.ratedPowerKw,
      efficiency: l.efficiency,
      powerFactor: l.powerFactor,
      demandFactor: l.demandFactor,
      phases: l.phases,
      start: l.start,
      note: l.note,
    })),
    drafts: [],
    simultaneity: FOOD_PLANT.simultaneity,
    simultaneityNote: "שיא הקירור בצהרי יום קיץ, השטיפה בסוף המשמרת, ומטעני המלגזות נטענים בעיקר בלילה.",
    loadsRevision: 0,
    circuits: {},
    sheets: {},
  };
}
