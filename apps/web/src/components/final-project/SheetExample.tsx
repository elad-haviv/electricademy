import { exampleProjectFile } from "@/lib/projectFile";
import { exampleSheets, sheetDef } from "@/lib/sheetDefs";
import { SheetTable } from "./SheetTable";

/**
 * A worksheet of the example facility, calculated by the same code as the learner's own sheet, so a figure
 * in a lesson cannot drift from the calculation.
 */
export function SheetExample({ id, title, rows, fields, outputs }: { id: string; title?: string; rows?: string[]; fields?: string[]; outputs?: string[] }) {
  const def = sheetDef(id);
  const file = { ...exampleProjectFile(), sheets: exampleSheets() };
  const heading = `${title ?? def.title}, מפעל הדוגמה`;
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">{heading}</figcaption>
      {!def.single && <p className="mb-2 text-xs text-slate-600 md:hidden dark:text-slate-400">הטבלה רחבה מהמסך. גללו אותה הצידה.</p>}
      <SheetTable def={def} rows={file.sheets[id]!.rows} file={file} only={{ rows, fields, outputs }} label={heading} />
    </figure>
  );
}
