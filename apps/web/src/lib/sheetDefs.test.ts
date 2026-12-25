import { describe, expect, it } from "vitest";
import { FINAL_PROJECT_TRACK, getModule } from "@electricademy/content";
import { consistency } from "./consistency";
import { unitTasks } from "./finalProjectUnits";
import { emptyProjectFile, exampleProjectFile, projectFileSchema } from "./projectFile";
import { evaluateRow, fieldError, missingFields, newRow, sheetNumber, sheetProgress, sheetSchema } from "./projectSheets";
import { exampleSheets, sheetDef, SHEETS } from "./sheetDefs";

const file = { ...exampleProjectFile(), sheets: exampleSheets() };
const value = (id: string, row: string | number, label: string) => {
  const rows = file.sheets[id]!.rows;
  const r = typeof row === "number" ? rows[row]! : rows.find((x) => x.values.name === row)!;
  return evaluateRow(sheetDef(id), r, rows, file)!.outputs.find((o) => o.label === label)!.value;
};

describe("worksheets", () => {
  it("belong to a unit of the course, with distinct ids and fields", () => {
    expect(new Set(SHEETS.map((s) => s.id)).size).toBe(SHEETS.length);
    for (const s of SHEETS) {
      expect(getModule(FINAL_PROJECT_TRACK, s.unit), s.id).toBeTruthy();
      expect(new Set(s.fields.map((f) => f.key)).size).toBe(s.fields.length);
      if (!s.single) expect(s.fields[0]!.key).toBe("name");
    }
  });
  it.each(SHEETS.map((s) => [s.id, s] as const))("the example of %s is complete and passes its own checks", (id, def) => {
    expect(sheetSchema.safeParse(file.sheets[id]).success).toBe(true);
    for (const row of file.sheets[id]!.rows) {
      expect(missingFields(def, row), `${id} ${row.values.name}`).toEqual([]);
      for (const k of Object.keys(row.values)) expect(def.fields.some((f) => f.key === k), `${id}.${k}`).toBe(true);
      for (const f of def.fields) if (f.kind === "select" && row.values[f.key]) expect(f.options!.some((o) => o.value === row.values[f.key]), `${id}.${f.key}=${row.values[f.key]}`).toBe(true);
      const result = evaluateRow(def, row, file.sheets[id]!.rows, file);
      expect(result, `${id} ${row.values.name}`).not.toBeNull();
      if (id !== "drawings") expect(result!.checks.filter((c) => !c.ok).map((c) => c.text), `${id} ${row.values.name}`).toEqual([]);
    }
  });
  it("give the figures the lessons quote", () => {
    expect(value("fault", 0, "זרם הקצר הכולל")).toBe("30.5");
    expect(value("fault", 0, "זרם השיא")).toBe("68.4");
    expect(value("transformer", 0, "הספק מדומה היום")).toBe("739.4");
    expect(value("lines", "הזנה לל-7", "זרם התקלה המזערי")).toBe("847");
    expect(value("lines", "תאורת השביל", "זרם התקלה המזערי")).toBe("222");
    expect(value("motors", "מדחס קירור K1", "זרם נקוב")).toBe("160.1");
    expect(value("essential", 0, "נשאר בעבודת גנרטור")).toBe("293.7");
    expect(value("generator", 0, "צניחת המתח בהתנעה")).toBe("13.4");
  });
  it("fill themselves from the rest of the file", () => {
    for (const s of SHEETS) for (const values of s.suggest?.(file) ?? []) for (const k of Object.keys(values)) expect(s.fields.some((f) => f.key === k), `${s.id}.${k}`).toBe(true);
    expect(sheetDef("motors").suggest!(file).length).toBeGreaterThan(10);
  });
  it("read numbers as typed", () => {
    expect(sheetNumber("1,5")).toBe(1.5);
    expect(sheetNumber("12 kW")).toBeNull();
    expect(fieldError({ key: "x", label: "x", kind: "number" }, "0")).not.toBeNull();
    expect(fieldError({ key: "x", label: "x", kind: "number", min: 0 }, "0")).toBeNull();
    expect(newRow(sheetDef("lines"), [{ id: "1", values: {} }]).id).toBe("2");
  });
  it("do not follow a loop of lines for ever", () => {
    const rows = [
      { id: "1", values: { ...file.sheets.lines!.rows[0]!.values, name: "א", up: "ב" } },
      { id: "2", values: { ...file.sheets.lines!.rows[0]!.values, name: "ב", up: "א" } },
    ];
    expect(evaluateRow(sheetDef("lines"), rows[0]!, rows, file)).not.toBeNull();
  });
});

describe("the file", () => {
  it("opens when it was saved before there were worksheets", () => {
    const { sheets: _none, ...old } = emptyProjectFile();
    void _none;
    expect(projectFileSchema.parse(old).sheets).toEqual({});
  });
  it("agrees with itself in the example, and says what is missing in an empty one", () => {
    expect(consistency(file).filter((i) => i.ok === false).map((i) => i.id)).toEqual(["motors", "shock"]);
    expect(consistency(emptyProjectFile()).every((i) => i.ok === null)).toBe(true);
    const wrong = { ...file, sheets: { ...file.sheets, fault: { rows: [{ id: "1", values: { ...file.sheets.fault!.rows[0]!.values, kva: "800" } }] } } };
    expect(consistency(wrong).find((i) => i.id === "kva-fault")!.ok).toBe(false);
  });
  it("turns into tasks for every unit", () => {
    for (const s of SHEETS) expect(unitTasks(s.unit, file, { started: 1, incomplete: 0, reasons: 1 }).some((t) => t.id === `sheet-${s.id}` && t.done)).toBe(true);
    expect(sheetProgress(sheetDef("lighting"), emptyProjectFile()).started).toBe(0);
  });
});
