import type { ProjectFileData } from "@/lib/projectFile";
import { evaluateRow, isEmptyRow, missingFields, type SheetDef, type SheetField, type SheetResult, type SheetRow } from "@/lib/projectSheets";
import { cn } from "@electricademy/ui";
import { Ltr } from "./fields";
import { Mixed } from "./Mixed";

/** What a field's stored value reads as. */
export function shownValue(field: SheetField, value: string | undefined): string {
  const v = value?.trim() ?? "";
  return field.kind === "select" ? (field.options?.find((o) => o.value === v)?.label ?? v) : v;
}

const Unit = ({ unit }: { unit?: string }) => (unit ? <>, <Ltr>{unit}</Ltr></> : null);

export function Verdict({ result }: { result: SheetResult | null }) {
  if (!result || result.checks.length === 0) return null;
  const failed = result.checks.filter((c) => !c.ok);
  return failed.length === 0 ? (
    <span className="font-semibold text-emerald-800 dark:text-emerald-300">✓ תקין</span>
  ) : (
    <span className="font-semibold text-rose-800 dark:text-rose-200">
      ✕ <Mixed text={failed.map((c) => c.text).join(". ")} />
    </span>
  );
}

/**
 * A worksheet to read, not to edit: a table of its rows with the calculated columns, or a list for a single
 * form. Used for the example facility, the project file and the printed book.
 */
export function SheetTable({ def, rows: all, file, only, print, label }: { def: SheetDef; rows: readonly SheetRow[]; file: ProjectFileData; only?: { rows?: string[]; fields?: string[]; outputs?: string[] }; print?: boolean; label: string }) {
  const rows = all.filter((r) => !isEmptyRow(def, r) && (!only?.rows || only.rows.includes(r.values.name ?? "")));
  const evaluated = rows.map((row) => ({ row, result: evaluateRow(def, row, all, file) }));
  const fields = def.fields.filter((f) => (!only?.fields || f.key === "name" || only.fields.includes(f.key)) && rows.some((r) => r.values[f.key]?.trim()));
  const labels = [...new Set(evaluated.flatMap((e) => e.result?.outputs.map((o) => o.label) ?? []))].filter((l) => !only?.outputs || only.outputs.includes(l));
  const cell = print ? "border border-slate-400 px-1.5 py-1 text-start align-top" : "px-2 py-1.5 text-start align-top";

  if (def.single) {
    const [first] = evaluated;
    if (!first) return null;
    return (
      <div className="space-y-3 text-sm">
        <dl className={cn("grid gap-x-6 sm:grid-cols-2", !print && "rounded-xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800")}>
          {fields.map((f) => (
            <div key={f.key} className={cn("border-b border-slate-200 py-1.5 dark:border-slate-800", f.kind === "long" ? "sm:col-span-2" : "flex justify-between gap-3")}>
              <dt className="text-slate-600 dark:text-slate-400"><Mixed text={f.label} /></dt>
              <dd className="font-semibold">
                {f.kind === "number" ? <Ltr>{first.row.values[f.key]} {f.unit}</Ltr> : <Mixed text={shownValue(f, first.row.values[f.key])} />}
              </dd>
            </div>
          ))}
          {first.result?.outputs.filter((o) => labels.includes(o.label)).map((o, i) => (
            <div key={`o${i}`} className="flex justify-between gap-3 border-b border-slate-200 bg-slate-50 px-1 py-1.5 dark:border-slate-800 dark:bg-slate-800/60">
              <dt><Mixed text={o.label} /></dt>
              <dd className="font-bold"><Ltr>{o.value} {o.unit}</Ltr></dd>
            </div>
          ))}
        </dl>
        {first.result ? <ul className="!my-0 !list-none space-y-0.5 !ps-0">{first.result.checks.map((c) => <li key={c.text} className={c.ok ? "text-emerald-800 dark:text-emerald-300" : "font-semibold text-rose-800 dark:text-rose-200"}>{c.ok ? "✓" : "✕"} <Mixed text={c.text} /></li>)}</ul> : <p>עוד חסר: {missingFields(def, first.row).join(", ")}</p>}
      </div>
    );
  }
  const totals = def.total?.(evaluated.filter((e) => e.result).map((e) => e.row), file) ?? [];
  return (
    <div className="space-y-2">
      {!print && (
        <ul className="!my-0 grid !list-none gap-3 !ps-0 md:hidden">
          {evaluated.map(({ row, result }) => {
            const [first, ...rest] = fields;
            const outputs = (result?.outputs ?? []).filter((o) => labels.includes(o.label));
            return (
              <li key={row.id} className="!my-0 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <p className="!my-0 text-base font-bold">{first && <Mixed text={shownValue(first, row.values[first.key])} />}</p>
                {def.evaluate && <p className="!my-0">{result ? <Verdict result={result} /> : "שורה חלקית"}</p>}
                {outputs.length > 0 && (
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
                    {outputs.map((o, i) => (
                      <div key={i}>
                        <dt className="text-xs text-slate-600 dark:text-slate-400"><Mixed text={o.label} /></dt>
                        <dd className="font-bold">{/[֐-׿]/.test(o.value) ? o.value : <Ltr>{o.value} {o.unit}</Ltr>}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {rest.length > 0 && (
                  <details open={outputs.length === 0} className="mt-1">
                    <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand-700 dark:text-brand-300">הנתונים שהוזנו</summary>
                    <dl className="space-y-1">
                      {rest.filter((f) => row.values[f.key]?.trim()).map((f) => (
                        <div key={f.key} className={f.kind === "long" || f.kind === "text" ? "" : "flex justify-between gap-3"}>
                          <dt className="text-slate-600 dark:text-slate-400"><Mixed text={f.label} /></dt>
                          <dd className="font-semibold">{f.kind === "number" ? <Ltr>{row.values[f.key]} {f.unit}</Ltr> : <Mixed text={shownValue(f, row.values[f.key])} />}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div role="region" aria-label={label} tabIndex={0} className={cn("overflow-x-auto", !print && "max-md:hidden", print ? "print:overflow-visible" : "rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800")}>
        <table className={cn("w-full text-sm tabular-nums", print && "border-collapse print:text-[8.5pt]")} style={print ? undefined : { minWidth: `${Math.max(24, (fields.length + labels.length) * 5.5)}rem` }}>
          <thead className="text-xs">
            <tr>
              {fields.map((f) => <th key={f.key} scope="col" className={cn(cell, "align-bottom font-semibold", !print && "text-slate-600 dark:text-slate-400", (f.kind === "long" || f.key === "name") && "min-w-36")}><Mixed text={f.label} /><Unit unit={f.unit} /></th>)}
              {labels.map((l) => <th key={l} scope="col" className={cn(cell, "align-bottom font-semibold", !print && "bg-slate-50 text-slate-700 dark:bg-slate-800/60 dark:text-slate-300")}><Mixed text={l} /><Unit unit={evaluated.flatMap((e) => e.result?.outputs ?? []).find((o) => o.label === l)?.unit} /></th>)}
              {def.evaluate && <th scope="col" className={cn(cell, "min-w-24 align-bottom font-semibold")}>בדיקה</th>}
            </tr>
          </thead>
          <tbody>
            {evaluated.map(({ row, result }) => (
              <tr key={row.id} className="border-t border-slate-200 dark:border-slate-800">
                {fields.map((f, i) => {
                  const text = shownValue(f, row.values[f.key]);
                  const body = f.kind === "number" ? <Ltr>{text || "–"}</Ltr> : text ? <Mixed text={text} /> : "–";
                  return i === 0 ? <th key={f.key} scope="row" className={cn(cell, "font-semibold")}>{body}</th> : <td key={f.key} className={cell}>{body}</td>;
                })}
                {labels.map((l) => <td key={l} className={cn(cell, "font-semibold", !print && "bg-slate-50 dark:bg-slate-800/60")}>{(() => { const v = result?.outputs.find((o) => o.label === l)?.value; return v ? <Mixed text={v} /> : "–"; })()}</td>)}
                {def.evaluate && <td className={cell}>{result ? <Verdict result={result} /> : "שורה חלקית"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totals.length > 0 && <p className="text-sm">{totals.map((o, i) => <span key={i}>{i > 0 && " · "}<bdi><Mixed text={o.label} />: <Ltr className="font-bold">{o.value} {o.unit}</Ltr></bdi></span>)}</p>}
    </div>
  );
}
