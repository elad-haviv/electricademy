import { z } from "zod";
import type { ProjectFileData } from "./projectFile";

/**
 * Worksheets of the project file (גיליונות): what the learner fills in for the units after the load table.
 * A sheet is a list of rows, or one form, described by data: its fields, and a function that calculates from
 * them. Values are stored as typed, so an unfinished row is saved like any other. Browser-safe.
 */

export const MAX_SHEET_ROWS = 80;
const MAX_VALUE = 600;

export const sheetSchema = z.object({
  rows: z
    .array(z.object({ id: z.string().min(1).max(16), values: z.record(z.string().max(24), z.string().max(MAX_VALUE, "הטקסט ארוך מדי")) }))
    .max(MAX_SHEET_ROWS, `אפשר לשמור עד ${MAX_SHEET_ROWS} שורות בגיליון`),
});
export type SheetData = z.infer<typeof sheetSchema>;
export type SheetRow = SheetData["rows"][number];

export interface SheetField {
  key: string;
  label: string;
  unit?: string;
  hint?: string;
  /** `row`: the name of another row of the same sheet. */
  kind: "text" | "long" | "number" | "select" | "row";
  options?: readonly { value: string; label: string }[];
  optional?: boolean;
  min?: number;
  max?: number;
  /** Where the number comes from or why it was chosen: needed for a complete row, not for the calculation. */
  note?: boolean;
  /** Filled in when a row is added; for a value most learners keep. */
  initial?: string;
}

export interface SheetOutput {
  label: string;
  value: string;
  unit?: string;
}
export interface SheetCheck {
  ok: boolean;
  text: string;
}
export interface SheetResult {
  outputs: SheetOutput[];
  checks: SheetCheck[];
}

/** What a sheet's calculation reads: the row's own values, the other rows, and the rest of the file. */
export interface SheetContext {
  n: (key: string) => number;
  /** A number the learner may leave empty. */
  opt: (key: string) => number | null;
  t: (key: string) => string;
  row: SheetRow;
  rows: readonly SheetRow[];
  file: ProjectFileData;
}

export interface SheetAsk {
  /** Label of the output that is asked for. */
  output: string;
  question: string;
  hint: string;
  /** How far the answer may be, as a part of the result. */
  tolerance: number;
}

export interface SheetDef {
  id: string;
  /** Slug of the unit it belongs to. */
  unit: string;
  title: string;
  /** What one row is, for the buttons: "חלל", "מנוע". */
  item: string;
  /** One form instead of a list of rows. */
  single?: boolean;
  /** The first field names the row and has the key `name`, except in a single form. */
  fields: readonly SheetField[];
  evaluate?: (c: SheetContext) => SheetResult;
  /** Figures under the list, from its complete rows. */
  total?: (rows: readonly SheetRow[], file: ProjectFileData) => SheetOutput[];
  /** Rows (or, in a single form, values) that the rest of the file already knows. */
  suggest?: (file: ProjectFileData) => Record<string, string>[];
  /** Said on the button that brings them in. */
  suggestLabel?: string;
  /** One result the learner works out alone, the first time, before the sheet shows its results. */
  ask?: SheetAsk;
  /** The example facility's rows. */
  example: readonly Record<string, string>[];
}

/** Reads a number as typed, with a comma or a full stop; null when it is not one. */
export function sheetNumber(text: string | undefined): number | null {
  const clean = (text ?? "").trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(clean)) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** What is wrong with a value; null when it is fine or merely missing. */
export function fieldError(field: SheetField, value: string | undefined): string | null {
  if (field.kind !== "number" || !value?.trim()) return null;
  const n = sheetNumber(value);
  if (n === null) return "צריך להיות מספר";
  const min = field.min ?? 0;
  if (field.min === undefined ? n <= 0 : n < min) return field.min === undefined ? "צריך להיות גדול מאפס" : `לא פחות מ-${min}`;
  if (field.max === 1 && n > 1) return `כותבים כשבר, עד 1. למשל ${n > 10 && n <= 100 ? Number((n / 100).toFixed(4)) : "0.92"}`;
  if (field.max !== undefined && n > field.max) return `לא יותר מ-${field.max}`;
  return null;
}

const isMissing = (f: SheetField, row: SheetRow) => (!f.optional && !row.values[f.key]?.trim()) || fieldError(f, row.values[f.key]) !== null;
/** A reason or a source: the row is not complete without it, but it can be calculated. */
const isNote = (f: SheetField) => f.kind === "long" || f.note === true;

/** Labels of the fields that still keep a row from being complete. */
export const missingFields = (def: SheetDef, row: SheetRow): string[] => def.fields.filter((f) => isMissing(f, row)).map((f) => f.label);
/** Labels of the fields without which the row cannot be calculated. */
export const missingForResult = (def: SheetDef, row: SheetRow): string[] => def.fields.filter((f) => !isNote(f) && isMissing(f, row)).map((f) => f.label);
/** Labels of the fields that hold something that cannot be right. */
export const wrongFields = (def: SheetDef, row: SheetRow): string[] => def.fields.filter((f) => fieldError(f, row.values[f.key]) !== null).map((f) => f.label);

export const isEmptyRow = (def: SheetDef, row: SheetRow): boolean => def.fields.every((f) => !row.values[f.key]?.trim() || row.values[f.key] === f.initial);

/** The row's calculation; null while fields are missing or the values contradict one another. */
export function evaluateRow(def: SheetDef, row: SheetRow, rows: readonly SheetRow[], file: ProjectFileData): SheetResult | null {
  if (missingForResult(def, row).length > 0) return null;
  if (!def.evaluate) return { outputs: [], checks: [] };
  const opt = (key: string) => sheetNumber(row.values[key]);
  try {
    return def.evaluate({
      opt,
      n: (key) => {
        const v = opt(key);
        if (v === null) throw new Error(`${def.id}.${key} is not a number`);
        return v;
      },
      t: (key) => row.values[key]?.trim() ?? "",
      row,
      rows,
      file,
    });
  } catch {
    return null;
  }
}

export const sheetRows = (file: Pick<ProjectFileData, "sheets">, id: string): SheetRow[] => file.sheets[id]?.rows ?? [];
/** One value of a single-form sheet, as a number; null when it was not filled in. */
export const sheetValue = (file: Pick<ProjectFileData, "sheets">, id: string, key: string): number | null => sheetNumber(sheetRows(file, id)[0]?.values[key]);

export function newRow(def: SheetDef, rows: readonly SheetRow[], values: Record<string, string> = {}): SheetRow {
  const used = new Set(rows.map((r) => r.id));
  let n = rows.length + 1;
  while (used.has(String(n))) n++;
  const initial = Object.fromEntries(def.fields.flatMap((f) => (f.initial ? [[f.key, f.initial]] : [])));
  return { id: String(n), values: { ...initial, ...values } };
}

export interface SheetProgress {
  /** Rows with something in them. */
  started: number;
  complete: number;
  /** Complete rows whose checks all pass. */
  passing: number;
}
export function sheetProgress(def: SheetDef, file: ProjectFileData): SheetProgress {
  const rows = sheetRows(file, def.id).filter((r) => !isEmptyRow(def, r));
  const results = rows.map((r) => (missingFields(def, r).length > 0 ? null : evaluateRow(def, r, rows, file)));
  return {
    started: rows.length,
    complete: results.filter((r) => r !== null).length,
    passing: results.filter((r) => r?.checks.every((c) => c.ok)).length,
  };
}
