/**
 * A table with more than Markdown can say: joined cells, column widths, and the looks a table has in Word. Used by the
 * page, by the visual editor and by the conversion between them. No code of the server here.
 */

export const TABLE_OPTIONS = ["headerRow", "headerCol", "totalRow", "totalCol", "bandRows", "bandCols"] as const;
export type TableOption = (typeof TABLE_OPTIONS)[number];

/** "headerRow bandRows" → the options that are on. Anything else in it is dropped. */
export const tableOptions = (value: unknown): TableOption[] => TABLE_OPTIONS.filter((o) => String(value ?? "").split(" ").includes(o));
export const PLAIN_TABLE: string = "headerRow";

export interface Span {
  colspan: number;
  rowspan: number;
}
export interface Placed extends Span {
  row: number;
  col: number;
}

const MAX_SIDE = 200;
const spanOf = (v: unknown) => Math.min(MAX_SIDE, Math.max(1, Math.trunc(Number(v)) || 1));
export const toSpan = (colspan: unknown, rowspan: unknown): Span => ({ colspan: spanOf(colspan), rowspan: spanOf(rowspan) });

/** Where each cell stands. `whole` is false when cells overlap, stick out or leave a hole. */
export function placeCells(rows: readonly (readonly Span[])[]): { cells: Placed[][]; cols: number; whole: boolean } {
  const taken = rows.map(() => new Set<number>());
  let whole = true;
  let area = 0;
  let cols = 0;
  const cells = rows.map((row, r) => {
    let col = 0;
    return row.map((span) => {
      while (taken[r]!.has(col)) col++;
      const placed = { ...span, row: r, col };
      for (let y = r; y < r + span.rowspan; y++) {
        for (let x = col; x < col + span.colspan; x++) {
          const line = taken[y];
          if (!line || line.has(x)) whole = false;
          else line.add(x);
        }
      }
      area += span.colspan * span.rowspan;
      col += span.colspan;
      cols = Math.max(cols, col);
      return placed;
    });
  });
  return { cells, cols, whole: whole && area === cols * rows.length };
}

/** The classes of a cell (globals.css, "table-*"), and whether it heads its row or its column. */
export function cellLook(at: Placed, rows: number, cols: number, options: readonly TableOption[]): { className: string; scope?: "row" | "col" } {
  const on = (o: TableOption) => options.includes(o);
  const headRow = on("headerRow") && at.row === 0;
  const headCol = on("headerCol") && at.col === 0;
  const total = (on("totalRow") && at.row + at.rowspan === rows && at.row > 0) || (on("totalCol") && at.col + at.colspan === cols && at.col > 0);
  const band = (on("bandRows") && (at.row - Number(on("headerRow"))) % 2 === 1) || (on("bandCols") && (at.col - Number(on("headerCol"))) % 2 === 1);
  return {
    className: headRow ? "table-head" : total ? "table-total" : headCol ? "table-head" : band ? "table-band" : "table-cell-plain",
    scope: headRow ? "col" : headCol ? "row" : undefined,
  };
}

/** "120 300" → the relative widths of the columns, or null when they do not fit the table. */
export function columnWidths(value: unknown, cols: number): number[] | null {
  const list = String(value ?? "").trim().split(/\s+/).map(Number);
  return list.length === cols && list.every((w) => Number.isInteger(w) && w >= 10 && w <= 5000) ? list : null;
}
export const percents = (widths: readonly number[]) => {
  const sum = widths.reduce((a, b) => a + b, 0);
  return widths.map((w) => `${Math.round((w / sum) * 10000) / 100}%`);
};
