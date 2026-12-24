"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClass, cn } from "@electricademy/ui";
import type { ProjectFileData } from "@/lib/projectFile";
import { evaluateRow, fieldError, isEmptyRow, MAX_SHEET_ROWS, missingFields, newRow, sheetRows, type SheetDef, type SheetField, type SheetRow } from "@/lib/projectSheets";
import { sheetDef } from "@/lib/sheetDefs";
import { Figure, isolate, Ltr, SelectField, TextField } from "./fields";
import { Mixed } from "./Mixed";
import { useProject, useProjectStore } from "./ProjectContext";
import { shownValue, Verdict } from "./SheetTable";

/** A worksheet of the learner's project file, filled in inside the lesson. It saves itself while they type. */
export function ProjectSheet({ id }: { id: string }) {
  const def = sheetDef(id);
  const store = useProjectStore();
  const snap = useProject();
  const file = snap.live;
  const stored = sheetRows(file, id);
  // A single form always has its one row on the page, stored or not.
  const rows = def.single && stored.length === 0 ? [newRow(def, [])] : stored;
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [removed, setRemoved] = useState<{ row: SheetRow; at: number } | null>(null);
  const [note, setNote] = useState("");
  const root = useRef<HTMLElement>(null);
  const headingId = useId();

  const save = (next: SheetRow[]) => {
    setNote("");
    store.setSheet(id, { rows: next });
  };
  const setValue = (row: SheetRow, key: string, value: string) => save(rows.map((r) => (r.id === row.id ? { ...r, values: { ...r.values, [key]: value } } : r)));
  const toggle = (rowId: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(rowId)) next.add(rowId);
      return next;
    });
  const focusRow = (rowId: string) => setTimeout(() => root.current?.querySelector<HTMLElement>(`[data-sheet-row="${CSS.escape(rowId)}"] :is(input, select, textarea)`)?.focus(), 50);
  const add = (from?: SheetRow) => {
    const row = newRow(def, rows, from ? { ...from.values, ...("name" in from.values ? { name: `${from.values.name} (עותק)` } : {}) } : {});
    setRemoved(null);
    save([...rows, row]);
    setOpen((s) => new Set(s).add(row.id));
    focusRow(row.id);
  };
  const remove = (row: SheetRow) => {
    const at = rows.indexOf(row);
    save(rows.filter((r) => r !== row));
    setRemoved({ row, at });
  };
  const bring = () => {
    const found = def.suggest?.(file) ?? [];
    if (def.single) {
      if (!found[0]) return setNote("עוד אין בתיק נתונים למלא מהם.");
      const row = rows[0]!;
      save([{ ...row, values: { ...row.values, ...found[0] } }]);
      return setNote("הנתונים מולאו מהתיק. בדקו אותם.");
    }
    const have = new Set(rows.map((r) => r.values.name?.trim()));
    const next = [...rows];
    for (const values of found) if (!have.has(values.name) && next.length < MAX_SHEET_ROWS) next.push(newRow(def, next, values));
    const added = next.length - rows.length;
    if (added > 0) save(next);
    setNote(added > 0 ? (added === 1 ? "נוספה שורה אחת. פתחו והשלימו אותה." : `נוספו ${added} שורות. פתחו והשלימו כל אחת.`) : found.length > 0 ? "כל השורות כבר בגיליון." : "עוד אין בתיק נתונים להביא מהם.");
  };
  const copy = async () => {
    const { html, text } = sheetForBook(def, rows, file);
    try {
      if (typeof ClipboardItem !== "undefined") await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      else await navigator.clipboard.writeText(text);
      setNote("הגיליון הועתק. הדביקו אותו בספר.");
    } catch {
      setNote("ההעתקה לא הצליחה בדפדפן הזה. אפשר להשתמש בגרסה להדפסה שבתיק הפרויקט.");
    }
  };

  const complete = rows.filter((r) => !isEmptyRow(def, r) && missingFields(def, r).length === 0);
  const totals = def.total && complete.length > 0 ? def.total(complete, file) : [];
  const small = "min-h-11 rounded-lg px-3 text-sm font-semibold text-brand-700 disabled:opacity-50 dark:text-brand-300";

  return (
    <section ref={root} id={`sheet-${id}`} aria-labelledby={headingId} className="lesson-widget my-8 scroll-mt-16 space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-300 lg:scroll-mt-36 dark:bg-slate-900/60 dark:ring-slate-700">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 id={headingId} className="!m-0 text-lg font-bold">
          {def.title}
        </h3>
        <SheetSaveState />
        <button type="button" disabled={complete.length === 0} onClick={copy} className={cn(small, "ms-auto")}>
          העתקה לספר
        </button>
      </div>
      {snap.status === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
          <span className="font-semibold">התיק השתנה במכשיר אחר או בלשונית אחרת. מה שהקלדתם כאן עוד לא נשמר.</span>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => store.resolve("theirs")} className={buttonClass("secondary", "min-h-11")}>
              טעינת הגרסה השמורה
            </button>
            <button type="button" onClick={() => store.resolve("mine")} className={buttonClass("primary", "min-h-11")}>
              שמירת מה שכאן
            </button>
          </span>
        </div>
      )}
      {def.suggest && (
        <button type="button" onClick={bring} className={buttonClass("secondary", "min-h-11")}>
          {def.suggestLabel}
        </button>
      )}
      <p role="status" className="text-sm font-semibold empty:hidden">
        {note}
      </p>

      {def.single ? (
        <div data-sheet-row={rows[0]!.id} className="rounded-xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <Fields def={def} row={rows[0]!} rows={rows} onChange={setValue} />
          <Results def={def} row={rows[0]!} rows={rows} file={file} />
        </div>
      ) : (
        <ul className="!my-0 !list-none space-y-2 !ps-0">
          {rows.map((row, i) => {
            const isOpen = open.has(row.id);
            const missing = missingFields(def, row);
            const result = evaluateRow(def, row, rows, file);
            const title = row.values.name?.trim() || `${def.item} ${i + 1}`;
            return (
              <li key={row.id} data-sheet-row={row.id} className="!my-0 rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
                <button type="button" aria-expanded={isOpen} onClick={() => toggle(row.id)} className="flex min-h-12 w-full items-start gap-3 px-4 py-2.5 text-start">
                  <span aria-hidden className={cn("mt-1 transition-transform", isOpen ? "rotate-0" : "rotate-90")}>
                    ▾
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      <Mixed text={title} />
                    </span>
                    {!isOpen && (
                      <span className="block text-sm text-slate-700 dark:text-slate-300">
                        {missing.length > 0 ? (
                          <>
                            חסר: <Mixed text={missing.slice(0, 3).join(", ")} />
                            {missing.length > 3 && ` ועוד ${missing.length - 3}`}
                          </>
                        ) : (
                          <>
                            {result?.outputs.slice(0, 3).map((o) => (
                              <span key={o.label} className="me-3 inline-block">
                                <Mixed text={o.label} /> <Ltr className="font-semibold">{/^[\d.–-]+$/.test(o.value) ? `${o.value} ${o.unit ?? ""}` : ""}</Ltr>
                                {!/^[\d.–-]+$/.test(o.value) && <strong>{o.value}</strong>}
                              </span>
                            ))}
                            <Verdict result={result} />
                          </>
                        )}
                      </span>
                    )}
                  </span>
                </button>
                {isOpen && (
                  <div className="border-t border-slate-200 p-4 dark:border-slate-800">
                    <Fields def={def} row={row} rows={rows} onChange={setValue} />
                    <Results def={def} row={row} rows={rows} file={file} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={rows.length >= MAX_SHEET_ROWS} onClick={() => add(row)} className={small}>
                        שכפול
                      </button>
                      <button type="button" onClick={() => remove(row)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 dark:text-rose-200">
                        מחיקה
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {removed && (
        <p role="status" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          השורה &quot;{removed.row.values.name || def.item}&quot; נמחקה.
          <button
            type="button"
            onClick={() => {
              save([...rows.slice(0, removed.at), removed.row, ...rows.slice(removed.at)]);
              setRemoved(null);
            }}
            className="min-h-11 px-2 text-brand-700 underline dark:text-brand-300"
          >
            ביטול המחיקה
          </button>
        </p>
      )}
      {!def.single && (
        <button type="button" disabled={rows.length >= MAX_SHEET_ROWS} onClick={() => add()} className={buttonClass(rows.length === 0 ? "primary" : "secondary", "min-h-11 w-full sm:w-auto")}>
          + הוספת {def.item}
        </button>
      )}
      {totals.length > 0 && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {totals.map((o, i) => (
            <Figure key={i} label={o.label} value={`${o.value} ${o.unit ?? ""}`} />
          ))}
        </dl>
      )}
    </section>
  );
}

function SheetSaveState() {
  const store = useProjectStore();
  const snap = useProject();
  const path = usePathname();
  if (snap.status === "error") {
    return (
      <span role="alert" className="text-sm font-semibold text-rose-800 dark:text-rose-200">
        לא נשמר. {snap.message}{" "}
        {snap.signedOut ? (
          <Link href={`/login?callbackUrl=${encodeURIComponent(path)}`} className="underline">
            התחברות
          </Link>
        ) : (
          <button type="button" onClick={() => void store.flush()} className="min-h-11 px-2 underline">
            לנסות שוב
          </button>
        )}
      </span>
    );
  }
  const text = snap.status === "waiting" || snap.status === "saving" ? "שומר…" : snap.status === "saved" ? "נשמר בתיק" : snap.status === "conflict" ? "" : "נשמר לבד תוך כדי הקלדה";
  return (
    <span data-save-state={snap.status} className="text-sm text-slate-600 dark:text-slate-400">
      {text}
    </span>
  );
}

function Fields({ def, row, rows, onChange }: { def: SheetDef; row: SheetRow; rows: readonly SheetRow[]; onChange: (row: SheetRow, key: string, value: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {def.fields.map((f) => (
        <SheetInput key={f.key} field={f} value={row.values[f.key] ?? ""} others={f.kind === "row" ? rows.flatMap((r) => (r !== row && r.values.name?.trim() ? [r.values.name.trim()] : [])) : []} onChange={(v) => onChange(row, f.key, v)} />
      ))}
    </div>
  );
}

function SheetInput({ field, value, others, onChange }: { field: SheetField; value: string; others: string[]; onChange: (v: string) => void }) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const label = (
    <>
      <Mixed text={field.label} />
      {field.unit && (
        <>
          , <Ltr>{field.unit}</Ltr>
        </>
      )}
      {field.optional && <span className="font-normal text-slate-600 dark:text-slate-400"> (לא חובה)</span>}
    </>
  );
  const hint = field.hint && <Mixed text={field.hint} />;
  if (field.kind === "select" || field.kind === "row") {
    const options = field.kind === "row" ? [{ value: "", label: "הלוח הראשי" }, ...others.map((o) => ({ value: o, label: o }))] : (field.options ?? []).map((o) => ({ value: o.value, label: /^[\d.]/.test(o.label) ? isolate(o.label) : o.label }));
    return <SelectField label={label} value={field.kind === "row" ? value : value || null} options={options} onChange={onChange} hint={hint} />;
  }
  if (field.kind === "long") {
    return (
      <div className="sm:col-span-2 xl:col-span-3">
        <label htmlFor={id} className="mb-1 block text-sm font-semibold">
          {label}
        </label>
        <textarea id={id} rows={2} maxLength={600} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-20 w-full rounded-xl bg-white px-3 py-2 text-base ring-1 ring-control outline-hidden focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark dark:focus:ring-brand-300" />
      </div>
    );
  }
  // While a number is being typed it may be unfinished, such as "-" or "4."; it is judged when the learner leaves it.
  const error = left ? (fieldError(field, value) ?? undefined) : undefined;
  return <TextField label={label} value={value} onChange={(v) => onChange(v.slice(0, 200))} onBlur={() => setLeft(true)} numeric={field.kind === "number"} hint={hint} error={error} />;
}

function Results({ def, row, rows, file }: { def: SheetDef; row: SheetRow; rows: readonly SheetRow[]; file: ProjectFileData }) {
  if (!def.evaluate) return null;
  const missing = missingFields(def, row);
  const result = evaluateRow(def, row, rows, file);
  return (
    <div aria-live="polite" className="mt-4 space-y-3">
      {!result ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {missing.length > 0 ? (
            <>
              התוצאות יופיעו כשתשלימו: <Mixed text={missing.join(", ")} />.
            </>
          ) : (
            "אי אפשר לחשב מהערכים האלה. בדקו שהם אפשריים יחד."
          )}
        </p>
      ) : (
        <>
          {result.outputs.length > 0 && (
            <dl className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {result.outputs.map((o, i) =>
                /[֐-׿]/.test(o.value) ? (
                  <div key={i} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                    <dt className="text-xs text-slate-600 dark:text-slate-400">{o.label}</dt>
                    <dd className="font-bold">{o.value}</dd>
                  </div>
                ) : (
                  <Figure key={i} label={<Mixed text={o.label} />} value={`${o.value} ${o.unit ?? ""}`} />
                ),
              )}
            </dl>
          )}
          <ul className="!my-0 !list-none space-y-1 !ps-0 text-sm">
            {result.checks.map((c) => (
              <li key={c.text} className={cn("!my-0 rounded-lg px-3 py-2 font-semibold", c.ok ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200" : "bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200")}>
                <span aria-hidden>{c.ok ? "✓" : "✕"}</span> <span className="sr-only">{c.ok ? "תקין: " : "לא תקין: "}</span>
                <Mixed text={c.text} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The complete rows as a table for Word and for plain text. */
function sheetForBook(def: SheetDef, rows: readonly SheetRow[], file: ProjectFileData) {
  const done = rows.flatMap((row) => {
    const result = isEmptyRow(def, row) ? null : evaluateRow(def, row, rows, file);
    return result ? [{ row, result }] : [];
  });
  const fields = def.fields.filter((f) => done.some(({ row }) => row.values[f.key]?.trim()));
  const labels = [...new Set(done.flatMap(({ result }) => result.outputs.map((o) => (o.unit ? `${o.label}, ${o.unit}` : o.label))))];
  const head = [...fields.map((f) => (f.unit ? `${f.label}, ${f.unit}` : f.label)), ...labels];
  const body = done.map(({ row, result }) => [
    ...fields.map((f) => shownValue(f, row.values[f.key])),
    ...labels.map((l) => result.outputs.find((o) => (o.unit ? `${o.label}, ${o.unit}` : o.label) === l)?.value ?? ""),
  ]);
  const lines = def.single && body[0] ? head.map((h, i) => [h, body[0]![i]!]) : [head, ...body];
  const html = `<table dir="rtl" border="1" style="border-collapse:collapse"><caption>${escapeHtml(def.title)}</caption>${lines.map((l, i) => `<tr>${l.map((c) => (i === 0 && !def.single ? `<th>${escapeHtml(c)}</th>` : `<td>${escapeHtml(c)}</td>`)).join("")}</tr>`).join("")}</table>`;
  return { html, text: lines.map((l) => l.join("\t")).join("\n") };
}
