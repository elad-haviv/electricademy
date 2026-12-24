import { loadRow, type LoadRowResult } from "@electricademy/calc";
import {
  LOAD_KIND_LABELS,
  loadSchema,
  MAIN_BOARD_ID,
  nextLoadId,
  nextPanelId,
  subPanelIds,
  type ProjectFileData,
  type ProjectLoad,
  type ProjectPanel,
} from "./projectFile";

/**
 * The load table while the learner is typing in it: every cell is the text they typed, valid or not.
 * Pure functions from one table to the next; rows that did not change keep their identity.
 */

export const ROW_FIELDS = ["name", "kind", "quantity", "ratedPowerKw", "efficiency", "powerFactor", "demandFactor", "phases", "note"] as const;
export type RowField = (typeof ROW_FIELDS)[number];
type NumericField = "quantity" | "ratedPowerKw" | "efficiency" | "powerFactor" | "demandFactor";
const NUMERIC_FIELDS: readonly RowField[] = ["quantity", "ratedPowerKw", "efficiency", "powerFactor", "demandFactor"];

export const FIELD_LABELS: Record<RowField, string> = {
  name: "שם הצרכן",
  kind: "סוג",
  quantity: "כמות",
  ratedPowerKw: "הספק ליחידה",
  efficiency: "נצילות",
  powerFactor: "cos φ",
  demandFactor: "מקדם ביקוש",
  phases: "מופעים",
  note: "נימוק למקדם הביקוש",
};
export const FIELD_MAX: Partial<Record<RowField, number>> = { name: 80, note: 200 };

export interface DraftRow extends Omit<ProjectLoad, NumericField>, Record<NumericField, string> {
  /** Identity of the row on the page; unlike `id` it survives a move to another panel. */
  key: string;
  /** The row the last time it was valid. Saved in place of a row that is being retyped, so a saved row never disappears. */
  last: ProjectLoad | null;
}

export interface DraftTable {
  /** In the order they are shown: the main board's own circuits come last. A name may still be empty. */
  panels: ProjectPanel[];
  rows: DraftRow[];
  /** The key of each panel's empty last row; typing in it turns it into a row and gives the panel a new one. */
  blanks: Record<string, string>;
  /** Counter behind the keys of empty rows. */
  seq: number;
  simultaneity: string;
  simultaneityNote: string;
}

/** Parses what a learner typed into a numeric field; a comma is the decimal sign, and a unit after the number is ignored. */
export function toNumber(s: string): number {
  const bare = s.trim().replace(/\s*(kw|kva|a|יח['׳]?|קו["״]ט)$/i, "");
  return bare === "" ? Number.NaN : Number(bare.replace(",", "."));
}

const text = (n: number) => String(Number(n.toFixed(4)));

/** A factor between 0 and 1 is often read off a nameplate as a percentage: "94.5%", or a number from 10 to 100, is taken as a fraction. */
export function parseFraction(s: string): number {
  const n = toNumber(s.replace("%", ""));
  return s.includes("%") || (n >= 10 && n <= 100) ? n / 100 : n;
}

const FRACTIONS: readonly RowField[] = ["efficiency", "powerFactor", "demandFactor"];
const parseField = (field: RowField, s: string) => (FRACTIONS.includes(field) ? parseFraction(s) : toNumber(s));

export interface RowCheck {
  load: ProjectLoad | null;
  result: LoadRowResult | null;
  /** Cells that hold something that cannot be used. */
  errors: Partial<Record<RowField, string>>;
  /** Cells still to be filled. */
  missing: RowField[];
}

const EXAMPLES: Partial<Record<RowField, string>> = { quantity: "2", ratedPowerKw: "75", efficiency: "0.945", powerFactor: "0.86", demandFactor: "0.8" };

const checks = new WeakMap<DraftRow, RowCheck>();

export function checkRow(row: DraftRow): RowCheck {
  const known = checks.get(row);
  if (known) return known;
  const check: RowCheck = { load: null, result: null, errors: {}, missing: [] };
  for (const f of ROW_FIELDS) if (f !== "note" && String(row[f]).trim() === "") check.missing.push(f);
  const parsed = loadSchema.safeParse({
    id: row.id,
    panel: row.panel,
    name: row.name,
    kind: row.kind,
    quantity: parseField("quantity", row.quantity),
    ratedPowerKw: parseField("ratedPowerKw", row.ratedPowerKw),
    efficiency: parseFraction(row.efficiency),
    powerFactor: parseFraction(row.powerFactor),
    demandFactor: parseFraction(row.demandFactor),
    phases: row.phases,
    start: row.start,
    note: row.note,
  });
  if (parsed.success) {
    check.load = parsed.data;
    try {
      check.result = loadRow(parsed.data);
    } catch {
      check.load = null;
    }
  } else {
    for (const issue of parsed.error.issues) {
      const f = issue.path[0] as RowField;
      if (check.missing.includes(f) || check.errors[f]) continue;
      check.errors[f] = NUMERIC_FIELDS.includes(f) && Number.isNaN(parseField(f, String(row[f]))) ? `כתבו מספר בלבד, למשל ${EXAMPLES[f]}` : issue.message;
    }
  }
  checks.set(row, check);
  return check;
}

/** A row nobody has typed anything in: it was never valid, and every cell the learner fills is empty. */
export const isBlank = (r: DraftRow) => r.last === null && [r.name, r.ratedPowerKw, r.powerFactor, r.demandFactor, r.note].every((v) => v.trim() === "") && (r.efficiency === "" || r.kind === "electric");

function blankRow(key: string, panel: string, id: string): DraftRow {
  return { key, id, panel, name: "", kind: "motor", quantity: "1", ratedPowerKw: "", efficiency: "", powerFactor: "", demandFactor: "", phases: 3, start: null, note: "", last: null };
}

/** What the empty last row of a panel shows. */
export const ghostRow = (key: string, panel: string) => blankRow(key, panel, "new");

function toRow(load: ProjectLoad): DraftRow {
  return {
    ...load,
    key: `r-${load.id}`,
    quantity: String(load.quantity),
    ratedPowerKw: text(load.ratedPowerKw),
    efficiency: text(load.efficiency),
    powerFactor: text(load.powerFactor),
    demandFactor: text(load.demandFactor),
    last: load,
  };
}

function withBlanks(t: DraftTable): DraftTable {
  const missing = t.panels.filter((p) => !t.blanks[p.id]);
  if (missing.length === 0) return t;
  let seq = t.seq;
  const blanks = { ...t.blanks };
  for (const p of missing) blanks[p.id] = `b-${p.id}-${seq++}`;
  return { ...t, blanks, seq };
}

/** The table of a stored file. A file with nothing in it opens with one unnamed panel, ready to be filled. */
export function toDraftTable(data: ProjectFileData): DraftTable {
  const main = data.panels.filter((p) => p.id === MAIN_BOARD_ID);
  const others = data.panels.filter((p) => p.id !== MAIN_BOARD_ID);
  if (others.length === 0 && data.loads.length === 0) others.push({ id: "1", name: "", fedFrom: null });
  // An unfinished row shows what was typed in it, over the saved row of the same id if there is one.
  const drafts = new Map(data.drafts.map((d) => [d.id, d]));
  const rows = data.loads.map(toRow).map((r): DraftRow => ({ ...r, ...drafts.get(r.id) }));
  const known = new Set(rows.map((r) => r.id));
  for (const d of data.drafts) if (!known.has(d.id)) rows.push({ ...d, key: `r-${d.id}`, start: null, last: null });
  return withBlanks({ panels: [...others, ...main], rows, blanks: {}, seq: 1, simultaneity: text(data.simultaneity), simultaneityNote: data.simultaneityNote });
}

/** The name shown and saved for a panel the learner has not named. */
export const panelName = (p: Pick<ProjectPanel, "id" | "name">) => p.name.trim() || `לוח ${p.id}`;

export function simultaneityOf(t: DraftTable): number | null {
  const n = toNumber(t.simultaneity);
  return n > 0 && n <= 1 ? n : null;
}

/**
 * The table as project-file data. "live" holds only the rows that are valid now, and is what the page calculates from.
 * "save" also keeps, for a saved row that is being retyped, its last valid version; what was typed goes into `drafts`.
 */
export function toFileData(t: DraftTable, base: ProjectFileData, purpose: "live" | "save"): ProjectFileData {
  const loads = t.rows.flatMap((r) => {
    const { load } = checkRow(r);
    if (load) return [load];
    return purpose === "save" && r.last ? [{ ...r.last, id: r.id, panel: r.panel }] : [];
  });
  const panels = t.panels
    .filter((p) => p.name.trim() !== "" || t.rows.some((r) => r.panel === p.id) || t.panels.some((x) => x.fedFrom === p.id))
    .map((p) => ({ ...p, name: panelName(p) }));
  const drafts = incompleteRows(t).map(({ key: _key, last: _last, start: _start, ...typed }) => {
    void [_key, _last, _start];
    return { ...typed, quantity: typed.quantity.slice(0, 40), ratedPowerKw: typed.ratedPowerKw.slice(0, 40), efficiency: typed.efficiency.slice(0, 40), powerFactor: typed.powerFactor.slice(0, 40), demandFactor: typed.demandFactor.slice(0, 40) };
  });
  return { ...base, panels, loads, drafts, simultaneity: simultaneityOf(t) ?? base.simultaneity, simultaneityNote: t.simultaneityNote.trim() };
}

/** Rows the learner started and that are not complete yet. */
export const incompleteRows = (t: DraftTable) => t.rows.filter((r) => !isBlank(r) && checkRow(r).load === null);

function patchRow(r: DraftRow, patch: Partial<DraftRow>): DraftRow {
  const next = { ...r, ...patch };
  const { load } = checkRow(next);
  if (!load) return next;
  const saved = { ...next, last: load };
  return saved;
}

/** Turns the empty last row `key` into a real row; a key that already is a row changes nothing. */
function ensureRow(t: DraftTable, key: string): DraftTable {
  if (t.rows.some((r) => r.key === key)) return t;
  const panel = Object.keys(t.blanks).find((id) => t.blanks[id] === key);
  if (!panel) return t;
  return {
    ...t,
    rows: [...t.rows, blankRow(key, panel, nextLoadId(panel, t.rows))],
    blanks: { ...t.blanks, [panel]: `b-${panel}-${t.seq}` },
    seq: t.seq + 1,
  };
}

const KINDS: Record<string, ProjectLoad["kind"]> = { motor: "motor", vfd: "vfd", electric: "electric" };

function fieldPatch(r: DraftRow, field: RowField, value: string): Partial<DraftRow> {
  if (field === "phases") return { phases: value === "1" ? 1 : 3 };
  if (field === "kind") {
    const kind = KINDS[value] ?? r.kind;
    // A consumer that is not a motor draws what its nameplate says; going back to a motor, that 1 is not its efficiency.
    if (kind === "electric") return { kind, efficiency: "1" };
    return r.kind === "electric" && r.efficiency === "1" ? { kind, efficiency: "" } : { kind };
  }
  return { [field]: value };
}

export function setCell(t: DraftTable, key: string, field: RowField, value: string): DraftTable {
  const next = ensureRow(t, key);
  return { ...next, rows: next.rows.map((r) => (r.key === key ? patchRow(r, fieldPatch(r, field, value)) : r)) };
}

/** Writes a number the way it was understood once the learner leaves its cell: "94.5%" becomes 0.945. */
export function tidyCell(t: DraftTable, key: string, field: RowField): DraftTable {
  const row = t.rows.find((r) => r.key === key);
  if (!row || !NUMERIC_FIELDS.includes(field)) return t;
  const n = parseField(field, String(row[field]));
  if (!Number.isFinite(n) || text(n) === row[field] || checkRow(row).errors[field]) return t;
  return { ...t, rows: t.rows.map((r) => (r === row ? patchRow(r, { [field]: text(n) }) : r)) };
}

/** Drops a row that was opened and left empty. */
export function dropIfBlank(t: DraftTable, key: string): DraftTable {
  const row = t.rows.find((r) => r.key === key);
  return row && isBlank(row) ? deleteRow(t, key) : t;
}

export const deleteRow = (t: DraftTable, key: string): DraftTable => ({ ...t, rows: t.rows.filter((r) => r.key !== key) });

/** A copy of a row right after it, without its name. */
export function duplicateRow(t: DraftTable, key: string): { table: DraftTable; key: string } {
  const at = t.rows.findIndex((r) => r.key === key);
  const row = t.rows[at];
  if (!row) return { table: t, key };
  const copy: DraftRow = { ...row, key: `b-${row.panel}-${t.seq}`, id: nextLoadId(row.panel, t.rows), name: "", last: null };
  return { table: { ...t, seq: t.seq + 1, rows: [...t.rows.slice(0, at + 1), copy, ...t.rows.slice(at + 1)] }, key: copy.key };
}

/** Moves a row to another panel, where it gets that panel's next id. */
export function moveRow(t: DraftTable, key: string, panel: string): DraftTable {
  const row = t.rows.find((r) => r.key === key);
  if (!row || row.panel === panel || !t.panels.some((p) => p.id === panel)) return t;
  const rest = t.rows.filter((r) => r.key !== key);
  return { ...t, rows: [...rest, patchRow(row, { panel, id: nextLoadId(panel, rest) })] };
}

export function addPanel(t: DraftTable): { table: DraftTable; id: string } {
  const id = nextPanelId(t.panels);
  const at = t.panels.findIndex((p) => p.id === MAIN_BOARD_ID);
  const panels = [...t.panels];
  panels.splice(at === -1 ? panels.length : at, 0, { id, name: "", fedFrom: null });
  return { table: withBlanks({ ...t, panels }), id };
}

export const setPanel = (t: DraftTable, id: string, patch: Partial<Omit<ProjectPanel, "id">>): DraftTable => ({ ...t, panels: t.panels.map((p) => (p.id === id ? { ...p, ...patch } : p)) });

/** Deletes a panel with its rows; panels that were fed from it are fed from what fed it. */
export function deletePanel(t: DraftTable, id: string): DraftTable {
  const panel = t.panels.find((p) => p.id === id);
  if (!panel || id === MAIN_BOARD_ID) return t;
  const { [id]: _gone, ...blanks } = t.blanks;
  void _gone;
  return {
    ...t,
    blanks,
    panels: t.panels.filter((p) => p.id !== id).map((p) => (p.fedFrom === id ? { ...p, fedFrom: panel.fedFrom } : p)),
    rows: t.rows.filter((r) => r.panel !== id),
  };
}

/* ---------- Paste ---------- */

/** "1,100" copied from a spreadsheet is a thousand and a hundred; typed by hand, a comma is the decimal sign. */
const THOUSANDS = /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;

function pastedCell(field: RowField, raw: string): string | null {
  const s = raw.replace(/[\u200e\u200f\u2066-\u2069]/g, "").trim();
  if (s === "") return null;
  if (field === "name" || field === "note") return s.slice(0, FIELD_MAX[field]);
  if (field === "kind") return /(לא|אינו) מנוע/.test(s) ? "electric" : /תדר|vfd|וסת/i.test(s) ? "vfd" : /מנוע|motor/i.test(s) ? "motor" : "electric";
  if (field === "phases") return /^1\b|חד/.test(s) ? "1" : "3";
  const bare = s.replace(/\s*(kw|יח['׳]?|קו["״]ט)$/i, "");
  if ((field === "ratedPowerKw" || field === "quantity") && THOUSANDS.test(bare)) return bare.replace(/,/g, "");
  return bare;
}

export interface PasteResult {
  table: DraftTable;
  rows: number;
  /** Nothing was written: without a header row, a number stands where the kind of consumer should be. */
  wrongOrder?: boolean;
  /** Pasted cells that hold something that cannot be used. */
  toFix: number;
}

/** Cells of a copied range, or null when the text is a single cell and the browser's own paste should handle it. */
export function parseRange(raw: string): string[][] | null {
  const body = raw.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  if (!/[\t\n]/.test(body)) return null;
  return body.split("\n").map((line) => line.split("\t"));
}

const HEADERS: [RegExp, RowField | null][] = [
  // Calculated columns, such as those of a table copied from here.
  [/זרם|^[pqis]\s|kvar|מזהה/i, null],
  [/נימוק|הערות|הסבר/, "note"],
  [/מקדם ה?ביקוש|^ביקוש|^k_?d$/i, "demandFactor"],
  [/נצילות|η|^eff/i, "efficiency"],
  [/cos|φ|(גורם|מקדם) ה?הספק|^pf$/i, "powerFactor"],
  [/מופע|phase/i, "phases"],
  [/כמות|יחידות|^qty/i, "quantity"],
  [/הספק|kw|power/i, "ratedPowerKw"],
  [/סוג|type/i, "kind"],
  [/צרכן|שם|תיאור|name/i, "name"],
];
/** The field each head of a copied table names; null for a column this table does not have. */
function headerFields(line: string[]): (RowField | null)[] {
  const taken = new Set<RowField>();
  return line.map((head) => {
    const f = HEADERS.find(([re]) => re.test(head.trim()))?.[1] ?? null;
    if (!f || taken.has(f)) return null;
    taken.add(f);
    return f;
  });
}

/** Writes a copied range from one cell on, down the rows of the same panel; rows that are missing are created.
 * A header row, when copied too, says which column is which. */
export function pasteRange(t: DraftTable, key: string, field: RowField, cells: string[][]): PasteResult {
  const named = headerFields(cells[0] ?? []);
  const isHeader = cells.length > 1 && named.filter(Boolean).length >= 2;
  const columns: (RowField | null)[] = isHeader ? named : ROW_FIELDS.slice(ROW_FIELDS.indexOf(field));
  const lines = (isHeader ? cells.slice(1) : cells).filter((line) => line.some((c) => c.trim() !== ""));
  const kindAt = columns.indexOf("kind");
  if (kindAt !== -1 && lines.some((line) => /^[\d.,]+%?$/.test((line[kindAt] ?? "").trim()))) return { table: t, rows: 0, toFix: 0, wrongOrder: true };

  let table = t;
  let toFix = 0;
  const panel = t.rows.find((r) => r.key === key)?.panel ?? Object.keys(t.blanks).find((id) => t.blanks[id] === key);
  if (!panel) return { table, rows: 0, toFix };
  const existing = t.rows.filter((r) => r.panel === panel).map((r) => r.key);
  const start = existing.indexOf(key);
  const targets = start === -1 ? [] : existing.slice(start);
  lines.forEach((line, n) => {
    const target = targets[n] ?? table.blanks[panel]!;
    table = ensureRow(table, target);
    const pasted: RowField[] = [];
    table = {
      ...table,
      rows: table.rows.map((r) => {
        if (r.key !== target) return r;
        let next = r;
        columns.forEach((f, i) => {
          if (!f) return;
          const value = pastedCell(f, line[i] ?? "");
          if (value === null) return;
          pasted.push(f);
          next = { ...next, ...fieldPatch(next, f, value) };
        });
        return patchRow(next, {});
      }),
    };
    const { errors } = checkRow(table.rows.find((r) => r.key === target)!);
    toFix += pasted.filter((f) => errors[f]).length;
  });
  return { table, rows: lines.length, toFix };
}

/* ---------- For the page ---------- */

export const KIND_SHORT: Record<ProjectLoad["kind"], string> = { motor: "מנוע", vfd: "משנה תדר", electric: "לא מנוע" };
export const KIND_LONG = LOAD_KIND_LABELS;

/** The panels a panel may be shown as feeding, by name: "כולל ל-6, ל-7". */
export const subPanelNames = (panels: readonly ProjectPanel[], id: string) => (id === MAIN_BOARD_ID ? [] : subPanelIds(panels, id).map((sub) => panelName(panels.find((p) => p.id === sub)!)));
