import { describe, expect, it } from "vitest";
import { addPanel, checkRow, deletePanel, dropIfBlank, duplicateRow, incompleteRows, moveRow, parseFraction, parseRange, pasteRange, setCell, setPanel, tidyCell, toDraftTable, toFileData, type DraftTable, type RowField } from "./projectDraft";
import { electricalChange, emptyProjectFile, exampleProjectFile, MAIN_BOARD_ID, projectFileSchema } from "./projectFile";

const PUMP: [RowField, string][] = [["name", "משאבה"], ["ratedPowerKw", "30"], ["efficiency", "94.5%"], ["powerFactor", "0.86"], ["demandFactor", "0.8"]];
const type = (t: DraftTable, key: string, cells: [RowField, string][]) => cells.reduce((s, [f, v]) => setCell(s, key, f, v), t);

describe("draft load table", () => {
  it("round-trips a stored file", () => {
    const file = exampleProjectFile();
    const out = toFileData(toDraftTable(file), file, "save");
    expect(new Set(out.loads.map((l) => JSON.stringify(l)))).toEqual(new Set(file.loads.map((l) => JSON.stringify(l))));
    expect(electricalChange(file, out)).toBe(false);
    expect(projectFileSchema.safeParse(out).success).toBe(true);
  });

  it("opens an empty file with one panel to fill, which is not saved until it is used", () => {
    const t = toDraftTable(emptyProjectFile());
    expect(t.panels.map((p) => p.id)).toEqual(["1", MAIN_BOARD_ID]);
    expect(toFileData(t, emptyProjectFile(), "save").panels.map((p) => p.id)).toEqual([MAIN_BOARD_ID]);
  });

  it("turns the empty last row into a row, under the same key, and adds a new empty one", () => {
    const t = toDraftTable(emptyProjectFile());
    const key = t.blanks["1"]!;
    const next = type(t, key, PUMP);
    expect(next.rows.map((r) => r.key)).toEqual([key]);
    expect(next.blanks["1"]).not.toBe(key);
    const saved = toFileData(next, emptyProjectFile(), "save");
    expect(saved.panels.find((p) => p.id === "1")?.name).toBe("לוח 1");
    expect(saved.loads[0]).toMatchObject({ id: "1-01", efficiency: 0.945 });
    expect(checkRow(next.rows[0]!).result?.unitCurrent).toBeCloseTo(53.28, 1);
  });

  it("keeps the last valid version of a saved row that is being retyped", () => {
    const file = exampleProjectFile();
    const t = toDraftTable(file);
    const row = t.rows[0]!;
    const next = setCell(t, row.key, "efficiency", "");
    expect(incompleteRows(next)).toHaveLength(1);
    expect(toFileData(next, file, "live").loads).toHaveLength(file.loads.length - 1);
    expect(toFileData(next, file, "save").loads.find((l) => l.id === row.id)?.efficiency).toBe(file.loads[0]!.efficiency);
  });

  it("does not send a new row before it is complete, and drops one that was left empty", () => {
    const t = toDraftTable(emptyProjectFile());
    const key = t.blanks["1"]!;
    const started = setCell(t, key, "name", "מפוח");
    expect(toFileData(started, emptyProjectFile(), "save").loads).toHaveLength(0);
    expect(dropIfBlank(started, key).rows).toHaveLength(1);
    expect(dropIfBlank(setCell(started, key, "name", ""), key).rows).toHaveLength(0);
  });

  it("reads efficiency as a percentage only when it can be nothing else", () => {
    expect(parseFraction("94.5%")).toBeCloseTo(0.945);
    expect(parseFraction("94.5")).toBeCloseTo(0.945);
    expect(parseFraction("0,945")).toBeCloseTo(0.945);
    expect(parseFraction("1.5")).toBe(1.5);
  });

  it("sets efficiency to 1 for a consumer that is not a motor, and clears it on the way back", () => {
    const t = toDraftTable(emptyProjectFile());
    const key = t.blanks["1"]!;
    const heater = setCell(t, key, "kind", "electric");
    expect(heater.rows[0]!.efficiency).toBe("1");
    expect(setCell(heater, key, "kind", "motor").rows[0]!.efficiency).toBe("");
  });

  it("pastes a range: header skipped, thousands read, missing rows created", () => {
    const t = toDraftTable(emptyProjectFile());
    const cells = parseRange("שם\tסוג\tכמות\tהספק\tנצילות\tcos\tkd\r\nמדחס\tמנוע\t2\t1,100\t94.5%\t0.86\t0.8\r\nגוף חימום\tחימום\t1\t24\t\t1\tx\r\n")!;
    const { table, rows, toFix } = pasteRange(t, t.blanks["1"]!, "name", cells);
    expect([rows, toFix]).toEqual([2, 1]);
    expect(checkRow(table.rows[0]!).load).toMatchObject({ kind: "motor", quantity: 2, ratedPowerKw: 1100, efficiency: 0.945 });
    expect(table.rows[1]).toMatchObject({ kind: "electric", efficiency: "1", demandFactor: "x" });
  });

  it("reads a header row in any order, and refuses a shifted range without one", () => {
    const t = toDraftTable(emptyProjectFile());
    const blank = t.blanks["1"]!;
    const { table } = pasteRange(t, blank, "name", parseRange("צרכן\tהספק (kW)\tכמות\tנצילות\tcos φ\tמקדם ביקוש\tP ביקוש (kW)\nמדחס\t15\t2\t0.9\t0.85\t0.8\t26.7")!);
    expect(checkRow(table.rows[0]!).load).toMatchObject({ ratedPowerKw: 15, quantity: 2, efficiency: 0.9, powerFactor: 0.85, demandFactor: 0.8, kind: "motor" });
    const shifted = pasteRange(t, blank, "name", parseRange("מדחס\t15\t2\t0.9")!);
    expect(shifted).toMatchObject({ wrongOrder: true, rows: 0 });
    expect(shifted.table).toBe(t);
  });

  it("keeps unfinished rows in the file, and brings them back", () => {
    const file = exampleProjectFile();
    let t = toDraftTable(file);
    t = setCell(t, t.rows[0]!.key, "efficiency", "abc");
    t = setCell(t, t.blanks["2"]!, "name", "מפוח");
    const saved = projectFileSchema.parse(toFileData(t, file, "save"));
    expect(saved.loads).toHaveLength(file.loads.length);
    const back = toDraftTable(saved);
    expect(back.rows[0]!.efficiency).toBe("abc");
    expect(back.rows.find((r) => r.name === "מפוח")).toMatchObject({ panel: "2", last: null });
    expect(incompleteRows(back)).toHaveLength(2);
  });

  it("accepts units and percentages, and tidies the cell", () => {
    const t = toDraftTable(emptyProjectFile());
    const key = t.blanks["1"]!;
    let next = type(t, key, [["name", "א"], ["ratedPowerKw", "75 kW"], ["efficiency", "94.5"], ["powerFactor", "86%"], ["demandFactor", "80%"]]);
    expect(checkRow(next.rows[0]!).load).toMatchObject({ ratedPowerKw: 75, powerFactor: 0.86, demandFactor: 0.8 });
    next = tidyCell(tidyCell(next, key, "ratedPowerKw"), key, "demandFactor");
    expect(next.rows[0]).toMatchObject({ ratedPowerKw: "75", demandFactor: "0.8" });
    expect(checkRow(setCell(next, key, "ratedPowerKw", "הרבה").rows[0]!).errors.ratedPowerKw).toContain("מספר בלבד");
  });

  it("leaves a single cell to the browser's own paste", () => {
    expect(parseRange("5.5\r\n")).toBeNull();
  });

  it("gives a moved or copied row an id of its own", () => {
    const t = toDraftTable(exampleProjectFile());
    const [a] = t.rows;
    const moved = moveRow(t, a!.key, "2");
    expect(moved.rows.find((r) => r.key === a!.key)).toMatchObject({ panel: "2" });
    const copy = duplicateRow(t, a!.key);
    expect(copy.table.rows[1]).toMatchObject({ key: copy.key, name: "" });
    for (const x of [moved, copy.table]) {
      expect(new Set(x.rows.map((r) => r.id)).size).toBe(x.rows.length);
      expect(new Set(x.rows.map((r) => r.key)).size).toBe(x.rows.length);
    }
  });

  it("feeds the sub-panels of a deleted panel from what fed it", () => {
    const first = addPanel(toDraftTable(exampleProjectFile()));
    const t = setPanel(first.table, first.id, { fedFrom: "5" });
    expect(deletePanel(t, "5").panels.find((p) => p.id === first.id)?.fedFrom).toBeNull();
  });
});

describe("electricalChange", () => {
  it("ignores names and reasons, and sees values", () => {
    const file = exampleProjectFile();
    const change = (patch: object) => ({ ...file, loads: file.loads.map((l, i) => (i === 0 ? { ...l, ...patch } : l)) });
    expect(electricalChange(file, change({ name: "אחר", note: "אחר" }))).toBe(false);
    expect(electricalChange(file, change({ ratedPowerKw: 1 }))).toBe(true);
  });
});
