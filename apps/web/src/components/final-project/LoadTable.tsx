"use client";

import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ClipboardEvent, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { roundTo, summarizeLoads, type LoadRowResult, type LoadSummary } from "@electricademy/calc";
import { buttonClass, cn } from "@electricademy/ui";
import { diagnoseCurrentGuess } from "@/lib/circuitCard";
import {
  checkRow,
  FIELD_LABELS,
  FIELD_MAX,
  ghostRow,
  isBlank,
  KIND_LONG,
  KIND_SHORT,
  panelName,
  parseRange,
  simultaneityOf,
  subPanelNames,
  toNumber,
  type DraftRow,
  type RowField,
} from "@/lib/projectDraft";
import { canFeedFrom, exampleProjectFile, LOAD_KINDS, MAIN_BOARD_ID, panelLoads, type ProjectLoad, type ProjectPanel } from "@/lib/projectFile";
import { ProjectStore, type ProjectSnapshot } from "@/lib/projectStore";
import { Ltr } from "./fields";
import { num, plain } from "./format";
import { usePanelOpen } from "./CourseShell";
import { useProjectStore, useSnapshot } from "./ProjectContext";

/**
 * The load table of the learner's project (unit 1): one table for the whole installation, grouped by panel,
 * filled in directly and calculated on every keystroke. From lg up it is a grid; below that each row is a card
 * that opens in place. The learner's table saves itself; the example facility is a sandbox that is never saved.
 */

const MAIN_GROUP = "מעגלים ישירים מהלוח הראשי";
const EMPTY = "–";
const NUMERIC: ReadonlySet<RowField> = new Set(["quantity", "ratedPowerKw", "efficiency", "powerFactor", "demandFactor"]);
const COLUMNS: { field: RowField; label: ReactNode; width: string }[] = [
  { field: "name", label: "צרכן", width: "9.5rem" },
  { field: "kind", label: "סוג", width: "6.25rem" },
  { field: "quantity", label: "כמות", width: "3rem" },
  { field: "ratedPowerKw", label: <>הספק ליחידה, <Ltr>kW</Ltr></>, width: "4.5rem" },
  { field: "efficiency", label: "נצילות", width: "4.25rem" },
  { field: "powerFactor", label: <Ltr>cos φ</Ltr>, width: "4rem" },
  { field: "demandFactor", label: "מקדם ביקוש", width: "4rem" },
  { field: "phases", label: "מופעים", width: "3.75rem" },
];
const COLUMN_ORDER = "צרכן, סוג, כמות, הספק, נצילות, cos φ, מקדם ביקוש, מופעים, נימוק";
/** Widths with the file open beside the table, or on a small laptop screen; the reason then takes a line of its own under the row. */
const COMPACT_WIDTHS = ["7.25rem", "6.25rem", "2.5rem", "3.75rem", "3.75rem", "3.25rem", "3.5rem", "3.25rem"];

// 16px on phones: Safari zooms the page into a field with smaller text.
const cellClass = "h-10 w-full bg-transparent px-2 text-base lg:text-sm outline-hidden focus:ring-2 focus:ring-brand-600 focus:ring-inset dark:focus:ring-brand-300";
const badCell = "bg-rose-50 ring-2 ring-rose-700 ring-inset dark:bg-rose-950/40 dark:ring-rose-400";
const computedCell = "bg-brand-50 px-1.5 font-mono tabular-nums dark:bg-brand-950/50";
const linkButton = "min-h-11 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50 dark:text-brand-300 dark:hover:bg-brand-950";

const kw = (v: number) => num(roundTo(v, 1), 1);
const VFD_NOTE = "זה זרם היסוד בלבד. זרם הכניסה של משנה התדר גבוה ממנו, ולוקחים אותו מדף הנתונים.";

type TextControl = HTMLInputElement | HTMLTextAreaElement;
const isText = (el: Element): el is TextControl => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;

const WIDE = "(min-width: 64rem)";
const ROOMY = "(min-width: 80rem)";
/** null until the browser says: both layouts are rendered and CSS shows the right one. */
function useMedia(media: string): boolean | null {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(media);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(media).matches,
    () => null,
  );
}

interface Group {
  panel: ProjectPanel;
  rows: DraftRow[];
  blank: DraftRow;
  /** The panel's own rows and those of its sub-panels: what its feeder carries. */
  feeder: LoadSummary | null;
  subs: string[];
  /** Rows left out of the totals because they are not complete. */
  incomplete: number;
}

function groupsOf(snap: ProjectSnapshot): Group[] {
  const { table, live } = snap;
  return table.panels.map((panel) => {
    const rows = table.rows.filter((r) => r.panel === panel.id);
    const results = resultsOf(panelLoads({ panels: table.panels, loads: live.loads }, panel.id, panel.id !== MAIN_BOARD_ID), table.rows);
    return {
      panel,
      rows,
      blank: ghostRow(table.blanks[panel.id]!, panel.id),
      feeder: results.length > 0 ? summarizeLoads(results) : null,
      subs: subPanelNames(table.panels, panel.id),
      incomplete: rows.filter((r) => !isBlank(r) && !checkRow(r).load).length,
    };
  });
}

function resultsOf(loads: readonly ProjectLoad[], rows: readonly DraftRow[]): LoadRowResult[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return loads.flatMap((l) => {
    const row = byId.get(l.id);
    return (row && checkRow(row).result) ?? [];
  });
}

interface Verdict {
  key: string;
  ok: boolean;
  text: string;
}

interface Toast {
  text: string;
  undo: boolean;
  /** On phones, what it is shown above: a row's key, a panel's id or "end". Unset: the top of the table. */
  at?: string;
}

export function ProjectLoadTable() {
  const mine = useProjectStore();
  const [sandbox] = useState(() => new ProjectStore(null, { data: exampleProjectFile(), revision: 0 }));
  const [example, setExample] = useState(false);
  return <LoadTable key={String(example)} store={example ? sandbox : mine} example={example} onExample={setExample} />;
}

function LoadTable({ store, example, onExample }: { store: ProjectStore; example: boolean; onExample: (on: boolean) => void }) {
  const snap = useSnapshot(store);
  const wide = useMedia(WIDE);
  const roomy = useMedia(ROOMY);
  const compact = usePanelOpen() || roomy === false;
  const root = useRef<HTMLElement>(null);
  const [said, setSaid] = useState<(Toast & { edits: number; id: number }) | null>(null);
  const setToast = (t: Toast) => setSaid((before) => ({ ...t, edits: store.getSnapshot().edits, id: (before?.id ?? 0) + 1 }));
  // Over at the next change to the table, so that its undo cannot take back something else.
  const toast = said?.edits === snap.edits ? said : null;
  const [menu, setMenu] = useState<{ key: string; button: HTMLElement } | null>(null);
  const [explained, setExplained] = useState<ReadonlySet<string>>(new Set());
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set(snap.table.rows.some((r) => r.panel === MAIN_BOARD_ID) ? [] : [MAIN_BOARD_ID]));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const groups = useMemo(() => groupsOf(snap), [snap]);

  useEffect(() => {
    // On a phone it is part of the table and covers nothing, so it can stay.
    if (!said || !wide) return;
    const id = setTimeout(() => setSaid(null), 10_000);
    return () => clearTimeout(id);
  }, [said, wide]);

  /** Focuses a control once React has rendered it. */
  const focusSoon = (selector: string) =>
    requestAnimationFrame(() => {
      const target = [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])].find((el) => el.getClientRects().length > 0);
      target?.focus();
      target?.scrollIntoView({ block: "nearest" });
    });

  /** Focuses the row or panel a message was about, without opening the keyboard of a phone. */
  const focusAt = (at: string | undefined) => {
    const key = at && CSS.escape(at);
    focusSoon(at === "end" ? "[data-panel-group]:last-of-type button" : key ? `.load-grid [data-row="${key}"][data-col="name"], [data-open-row="${key}"], [data-row-of="${key}"] button, [data-panel-group="${key}"] button` : "[aria-pressed=true]");
  };
  const endMessage = (undo: boolean) => {
    if (undo) store.undo();
    setSaid(null);
    focusAt(said?.at);
  };
  const toggle = (id: string) =>
    setClosed((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  function addPanel() {
    const id = store.addPanel();
    focusSoon(`[data-panel-name="${id}"]`);
  }
  const nameOf = (key: string | undefined) => `[data-row="${key}"][data-col="name"], [data-open-row="${key}"]`;
  function removeRow(key: string) {
    const group = groups.find((g) => g.rows.some((r) => r.key === key));
    const at = group?.rows.findIndex((r) => r.key === key) ?? 0;
    store.deleteRow(key);
    const following = (group?.rows[at + 1] ?? group?.blank)?.key;
    focusSoon(nameOf(following));
    setToast({ text: "השורה נמחקה.", undo: true, at: following });
  }
  function removePanel(panel: ProjectPanel) {
    store.deletePanel(panel.id);
    const following = groups[groups.findIndex((g) => g.panel.id === panel.id) + 1];
    const at = following?.panel.id ?? "end";
    focusAt(at);
    setToast({ text: `${panelName(panel)} נמחק, עם הצרכנים שלו.`, undo: true, at });
  }
  function paste(e: ClipboardEvent, key: string, field: RowField) {
    const cells = parseRange(e.clipboardData.getData("text/plain"));
    if (!cells) return;
    e.preventDefault();
    const { rows, toFix, wrongOrder } = store.paste(key, field, cells);
    if (wrongOrder) return setToast({ text: `לא הודבק: העמודות בסדר אחר. העתיקו גם את שורת הכותרות, או סדרו כך: ${COLUMN_ORDER}.`, undo: false, at: key });
    setToast({ text: `${rows === 1 ? "הודבקה שורה אחת" : `הודבקו ${rows} שורות`}.${toFix > 0 ? ` ${toFix === 1 ? "תא אחד לתיקון" : `${toFix} תאים לתיקון`}, מסומנים באדום.` : ""}`, undo: true, at: key });
  }
  function checkGuess(row: DraftRow, guess: number | null) {
    const { load, result } = checkRow(row);
    if (!load || !result) return;
    const ok = guess !== null && Math.abs(guess - result.unitCurrent) <= Math.max(0.05, result.unitCurrent * 0.02);
    const second = verdict?.key === row.key;
    if (guess !== null && !ok) {
      const why = diagnoseCurrentGuess(guess, load, result.unitCurrent) ?? `ההצבה: P / (${load.phases === 3 ? "√3 · " : ""}U · η · cos φ), עם U = ${load.phases === 3 ? "0.4" : "0.23"} kV.`;
      setVerdict({ key: row.key, ok, text: second ? `לא בדיוק. ${why}` : `עוד לא. ${why} נסו שוב.` });
      // The first miss gets a hint and another try; the second shows the calculation.
      if (!second) return;
    } else setVerdict(ok ? { key: row.key, ok, text: "נכון. מכאן הטבלה מחשבת בשבילכם." } : null);
    if (!ok) setExplained((s) => new Set(s).add(row.key));
    store.currentShown();
    const blank = groups.find((g) => g.panel.id === row.panel)?.blank.key;
    focusSoon(`[data-next-row], .load-grid [data-row="${blank}"][data-col="name"]`);
  }

  async function copyTable() {
    const { html, text } = tableForBook(snap, groups);
    try {
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      } else await navigator.clipboard.writeText(text);
      setToast({ text: "הטבלה הועתקה. הדביקו אותה בספר הפרויקט.", undo: false });
    } catch {
      setToast({ text: "ההעתקה לא הצליחה בדפדפן הזה. אפשר להשתמש בגרסה להדפסה שבתיק הפרויקט.", undo: false });
    }
  }

  const shared: LayoutProps = { store, snap, groups, closed, toggle, explained, verdict, compact, paste, checkGuess, addPanel, removePanel, focusSoon, openMenu: (key, button) => setMenu({ key, button }) };
  const notice = toast && <Notice key={toast.id} toast={toast} onUndo={() => endMessage(true)} onClose={() => endMessage(false)} />;
  // A row in a closed panel is not on the page; its panel is.
  const home = toast?.at && groups.find((g) => g.panel.id === toast.at || [...g.rows, g.blank].some((r) => r.key === toast.at));
  const noticeAt = home ? (closed.has(home.panel.id) ? home.panel.id : toast.at) : toast?.at === "end" ? "end" : undefined;
  const menuRow = menu && snap.table.rows.find((r) => r.key === menu.key);

  return (
    <section
      ref={root}
      id="load-table"
      // With the file panel minimised the table takes the page's whole width, not the reading column's.
      className="lesson-widget my-8 scroll-mt-4 space-y-3 lg:scroll-mt-36 lg:group-data-[panel=closed]/lesson:ms-[calc(50%-min(35rem,50vw-1.5rem))] lg:group-data-[panel=closed]/lesson:w-[min(70rem,calc(100vw-3rem))]"
      aria-label="טבלת העומסים"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div role="group" aria-label="איזו טבלה מוצגת" className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {[false, true].map((on) => (
            <button
              key={String(on)}
              type="button"
              aria-pressed={example === on}
              onClick={() => onExample(on)}
              className={cn("min-h-11 rounded-lg px-3 text-sm font-semibold", example === on ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100" : "text-slate-700 dark:text-slate-300")}
            >
              {on ? "מפעל הדוגמה" : "הפרויקט שלי"}
            </button>
          ))}
        </div>
        {example ? <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-950 dark:bg-amber-900 dark:text-amber-50">ארגז חול, לא נשמר</span> : <SaveState store={store} snap={snap} />}
        <div className="ms-auto flex">
          <button type="button" disabled={!snap.canUndo} onClick={store.undo} className={linkButton}>
            ביטול פעולה
          </button>
          {!example && (
            <button type="button" disabled={snap.live.loads.length === 0} onClick={copyTable} className={linkButton}>
              העתקה לספר
            </button>
          )}
        </div>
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

      {wide !== false && <Grid {...shared} example={example} />}
      {!noticeAt && notice}
      {wide !== true && <Cards {...shared} notice={notice} noticeAt={noticeAt} />}

      <div>
        <button type="button" onClick={addPanel} className={buttonClass("secondary", "min-h-11 w-full lg:w-auto")}>
          + הוספת לוח
        </button>
      </div>

      <Installation store={store} snap={snap} />

      {menu && menuRow && (
        <RowMenu
          key={menu.key}
          anchor={menu.button}
          row={menuRow}
          panels={snap.table.panels}
          explained={explained.has(menu.key)}
          canExplain={checkRow(menuRow).result !== null && snap.askKey !== menu.key}
          onClose={() => setMenu(null)}
          onExplain={() =>
            setExplained((s) => {
              const next = new Set(s);
              if (!next.delete(menu.key)) next.add(menu.key);
              return next;
            })
          }
          onDuplicate={() => {
            const key = store.duplicateRow(menu.key);
            focusSoon(nameOf(key));
          }}
          onMove={(panel) => {
            store.moveRow(menu.key, panel);
            focusSoon(nameOf(menu.key));
            setToast({ text: "השורה עברה ללוח אחר.", undo: true, at: menu.key });
          }}
          onDelete={() => removeRow(menu.key)}
        />
      )}

      <p role="status" className="sr-only">
        {toast && <span key={toast.id}>{toast.text}</span>}
      </p>
      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-lg ring-1 ring-white/20 max-lg:hidden dark:bg-slate-100 dark:text-slate-900">
          {toast.text}
          {toast.undo && (
            <button type="button" onClick={() => endMessage(true)} className="min-h-11 px-2 text-spark-300 underline dark:text-brand-800">
              ביטול
            </button>
          )}
        </div>
      )}
    </section>
  );
}

interface LayoutProps {
  store: ProjectStore;
  snap: ProjectSnapshot;
  groups: Group[];
  closed: ReadonlySet<string>;
  toggle: (id: string) => void;
  explained: ReadonlySet<string>;
  verdict: Verdict | null;
  compact: boolean;
  paste: (e: ClipboardEvent, key: string, field: RowField) => void;
  checkGuess: (row: DraftRow, guess: number | null) => void;
  addPanel: () => void;
  removePanel: (panel: ProjectPanel) => void;
  openMenu: (key: string, button: HTMLElement) => void;
  focusSoon: (selector: string) => void;
}

function SaveState({ store, snap }: { store: ProjectStore; snap: ProjectSnapshot }) {
  const path = usePathname() ?? "/";
  if (snap.status === "error") {
    return (
      <span role="alert" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-200">
        לא נשמר. {snap.message}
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
  const open = snap.incomplete === 0 ? "" : snap.incomplete === 1 ? "שורה אחת עוד לא מלאה, ולא נכללת בסיכום" : `${snap.incomplete} שורות עוד לא מלאות, ולא נכללות בסיכום`;
  const text = snap.status === "waiting" || snap.status === "saving" ? "שומר…" : snap.status === "conflict" ? "" : snap.status === "saved" || snap.started > 0 ? `נשמר בתיק${open ? `. ${open}` : ""}` : "הטבלה נשמרת לבד תוך כדי הקלדה";
  return <span data-save-state={snap.status} className="text-sm text-slate-600 dark:text-slate-400">{text}</span>;
}

/* ---------- Cells ---------- */

interface CellProps {
  store: ProjectStore;
  row: DraftRow;
  field: RowField;
  ghost: boolean;
  /** Set while the cell shows an error under the row. */
  errorId?: string;
  onFocusCell: (field: RowField) => void;
  onBlurCell: (field: RowField) => void;
  paste: LayoutProps["paste"];
  className?: string;
  /** On phones a visible label names the control instead. */
  id?: string;
}

function Cell({ store, row, field, ghost, errorId, onFocusCell, onBlurCell, paste, className, id }: CellProps) {
  const label = id ? undefined : ghost ? `${FIELD_LABELS[field]}, צרכן חדש` : `${FIELD_LABELS[field]}, ${row.name.trim() || row.id}`;
  const common = {
    id,
    "aria-label": label,
    "aria-invalid": errorId ? true : undefined,
    "aria-describedby": errorId,
    "data-row": row.key,
    "data-col": field,
    onFocus: () => onFocusCell(field),
    onBlur: () => onBlurCell(field),
  } as const;
  if (field === "kind") {
    return (
      <select {...common} value={row.kind} onChange={(e) => store.setCell(row.key, field, e.target.value)} className={cn(cellClass, "px-1", ghost && "text-slate-500 dark:text-slate-400", className)}>
        {LOAD_KINDS.map((k) => (
          <option key={k} value={k}>
            {id ? KIND_LONG[k] : KIND_SHORT[k]}
          </option>
        ))}
      </select>
    );
  }
  if (field === "phases") {
    return (
      <select {...common} value={row.phases} onChange={(e) => store.setCell(row.key, field, e.target.value)} className={cn(cellClass, "px-1", ghost && "text-slate-500 dark:text-slate-400", className)}>
        <option value={3}>{id ? "שלושה" : "3"}</option>
        <option value={1}>{id ? "אחד" : "1"}</option>
      </select>
    );
  }
  const numeric = NUMERIC.has(field);
  const askReason = field === "note" && row.demandFactor.trim() !== "" && row.note.trim() === "";
  const text = {
    ...common,
    autoComplete: "off",
    enterKeyHint: "next",
    maxLength: FIELD_MAX[field],
    value: ghost && field === "quantity" ? "" : row[field],
    placeholder: ghost && field === "name" ? "הוסיפו צרכן…" : askReason ? "למה המקדם הזה?" : undefined,
    onPaste: (e: ClipboardEvent) => paste(e, row.key, field),
    className: cn(cellClass, numeric && "px-1.5 text-right font-mono tabular-nums", field === "name" && "font-bold", askReason ? "placeholder:font-semibold placeholder:text-amber-800 dark:placeholder:text-amber-200" : "placeholder:text-slate-500 dark:placeholder:text-slate-400", !numeric && "block h-auto min-h-10 resize-none overflow-hidden py-2.5 leading-5 field-sizing-content not-supports-[field-sizing:content]:overflow-y-auto", errorId && badCell, className),
  } as const;
  if (numeric) return <input {...text} type="text" inputMode="decimal" dir="ltr" onChange={(e) => store.setCell(row.key, field, e.target.value)} />;
  // Names and reasons wrap, so that a long one can be read in the table; they stay a single line of text.
  // Safari before 26.2 does not size the field to its text: there `rows` makes room on a phone, and the rest scrolls.
  return <textarea {...text} rows={id ? Math.ceil((row[field].length || 1) / 34) : 1} onChange={(e) => store.setCell(row.key, field, e.target.value.replace(/\s*\n\s*/g, " "))} />;
}

let pointerDown = false;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => (pointerDown = true), true);
  for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, () => (pointerDown = false), true);
}
/** Leaving a cell can add or remove a line under it. During a click that waits, so that the button being clicked does not move away. */
function afterClick(run: () => void) {
  if (!pointerDown) return run();
  const end = () => {
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    setTimeout(run, 0);
  };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

/** Which cell of a row has the focus, and what may be said about the row meanwhile: nothing about the cell being typed in. */
function useRowFocus(store: ProjectStore, row: DraftRow) {
  const [active, setActive] = useState<RowField | null>(null);
  const [inside, setInside] = useState(false);
  const { errors, missing } = checkRow(row);
  const shown = (Object.keys(errors) as RowField[]).filter((f) => f !== active);
  const waiting = !inside && !isBlank(row) ? missing : [];
  const isMotor = waiting.includes("efficiency") && row.kind === "motor" ? ". לא מנוע? שנו את הסוג ל\"לא מנוע\"" : "";
  return {
    setActive,
    leaveCell: (field: RowField) => {
      store.leaveCell(row.key, field);
      afterClick(() => setActive((now) => (now === field ? null : now)));
    },
    shown,
    message: [...shown.map((f) => `${FIELD_LABELS[f]}: ${errors[f]}`), ...(waiting.length > 0 ? [`חסר: ${waiting.map((f) => FIELD_LABELS[f]).join(", ")}${isMotor}`] : [])].join(". "),
    onFocus: () => setInside(true),
    onBlur: (e: FocusEvent<HTMLElement>) => {
      const inRow = (el: Element | null) => el?.closest("[data-row-of]")?.getAttribute("data-row-of") === row.key;
      if (inRow(e.relatedTarget)) return;
      afterClick(() => {
        if (inRow(document.activeElement)) return;
        setInside(false);
        store.leaveRow(row.key);
      });
    },
  };
}

/* ---------- Desktop ---------- */

function Grid(props: LayoutProps & { example: boolean }) {
  const { store, snap, groups, closed, toggle, removePanel, compact } = props;
  const original = useRef<{ el: Element; value: string } | null>(null);

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    const el = e.target as TextControl | HTMLSelectElement;
    const { row: key, col } = el.dataset;
    if (!key || !col || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const cells = (selector: string) => [...e.currentTarget.querySelectorAll<HTMLElement>(selector)];
    const step = (list: HTMLElement[], by: number) => {
      const next = list[list.indexOf(el) + by];
      if (!next) return;
      e.preventDefault();
      next.focus();
      if (isText(next)) next.select();
    };
    if (e.key === "Enter") return step(cells(`[data-col="${col}"]`), e.shiftKey ? -1 : 1);
    if (!isText(el)) return;
    // Inside a name or a reason that takes several lines, the arrows first move the caret.
    const lines = el instanceof HTMLTextAreaElement && el.clientHeight > 44 && el.selectionStart === el.selectionEnd;
    if (e.key === "ArrowDown") return lines && el.selectionEnd < el.value.length ? undefined : step(cells(`[data-col="${col}"]`), 1);
    if (e.key === "ArrowUp") return lines && el.selectionStart > 0 ? undefined : step(cells(`[data-col="${col}"]`), -1);
    if (e.key === "Escape") {
      const before = original.current;
      if (before?.el === el && before.value !== el.value) store.setCell(key, col as RowField, before.value);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (e.shiftKey || el.selectionStart !== el.selectionEnd) return;
      const left = e.key === "ArrowLeft";
      const ltr = el.dir === "ltr";
      // The caret is at the edge it is moving towards: in right-to-left text the left edge is the end.
      const edge = left === ltr ? 0 : el.value.length;
      if (el.selectionStart !== edge) return;
      step(cells(`[data-row="${CSS.escape(key)}"]`), left ? 1 : -1);
    }
  }

  return (
    <div
      role="region"
      aria-label="הטבלה"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const el = e.target as Element;
        original.current = { el, value: isText(el) ? el.value : "" };
      }}
      className={cn(// Where the whole table fits, nothing scrolls sideways and the column heads can stay in view.
        "load-grid hidden overflow-x-auto xl:group-data-[panel=closed]/lesson:overflow-visible rounded-(--radius-card) bg-white ring-1 lg:block dark:bg-slate-900", props.example ? "ring-2 ring-amber-400" : "ring-slate-300 dark:ring-slate-700")}
    >
      <table className={cn("w-full table-fixed border-collapse text-sm", compact ? "min-w-[47.9rem]" : "min-w-[61rem]")}>
        <caption className="sr-only">טבלת העומסים לפי לוחות. מקלידים בתאים, והעמודות המחושבות מתעדכנות מיד.</caption>
        <colgroup>
          {COLUMNS.map((c, i) => (
            <col key={c.field} style={{ width: compact ? COMPACT_WIDTHS[i] : c.width }} />
          ))}
          {[0, 1, 2].map((i) => (
            <col key={i} style={{ width: compact ? "4rem" : "4.5rem" }} />
          ))}
          {!compact && <col />}
          <col style={{ width: compact ? "2.25rem" : "2.5rem" }} />
        </colgroup>
        <thead className="text-xs text-slate-700 xl:group-data-[panel=closed]/lesson:sticky xl:group-data-[panel=closed]/lesson:top-[7.75rem] xl:group-data-[panel=closed]/lesson:z-[15] dark:text-slate-300">
          <tr className="bg-white shadow-[0_1px_0_var(--color-slate-400)] dark:bg-slate-900 [&>th]:px-2 [&>th]:py-2 [&>th]:text-start [&>th:first-child]:rounded-ss-(--radius-card) [&>th:last-child]:rounded-se-(--radius-card) [&>th]:align-bottom [&>th]:font-semibold">
            {COLUMNS.map((c, i) => (
              <th key={c.field} scope="col" className={cn(i === 0 && "sticky start-0 z-10 bg-white dark:bg-slate-900")}>
                {c.label}
              </th>
            ))}
            <th scope="col" className="bg-brand-50 dark:bg-brand-950/50">זרם ליחידה, <Ltr>A</Ltr></th>
            <th scope="col" className="bg-brand-50 dark:bg-brand-950/50"><Ltr>P</Ltr> ביקוש, <Ltr>kW</Ltr></th>
            <th scope="col" className="bg-brand-50 dark:bg-brand-950/50"><Ltr>Q</Ltr> ביקוש, <Ltr>kvar</Ltr></th>
            {!compact && <th scope="col">נימוק למקדם הביקוש</th>}
            <th scope="col"><span className="sr-only">פעולות</span></th>
          </tr>
        </thead>
        {groups.map((g) => {
          const main = g.panel.id === MAIN_BOARD_ID;
          const open = !closed.has(g.panel.id);
          return (
            <tbody key={g.panel.id} data-panel-group={g.panel.id}>
              <tr className="border-t-2 border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800">
                <th scope="rowgroup" colSpan={compact ? 12 : 13} className="p-0 text-start font-normal">
                  <div className="sticky start-0 flex w-fit max-w-full items-center gap-2 px-1">
                    <Chevron open={open} name={main ? MAIN_GROUP : panelName(g.panel)} onClick={() => toggle(g.panel.id)} />
                    {main ? (
                      <span className="font-bold">
                        {MAIN_GROUP} <span className="font-normal text-slate-600 dark:text-slate-400">(רק אם יש)</span>
                      </span>
                    ) : (
                      <>
                        <PanelName store={store} panel={g.panel} className="w-52" />
                        <FedFrom store={store} panel={g.panel} panels={snap.table.panels} />
                      </>
                    )}
                    {!open && g.feeder && (
                      <span className="ms-2">
                        {main ? "זרם" : "זרם בהזנה"} <Ltr className="font-mono font-bold">{num(g.feeder.current, 0)} A</Ltr>
                      </span>
                    )}
                    {!main && (
                      <button type="button" onClick={() => removePanel(g.panel)} className="min-h-10 rounded-lg px-2 text-slate-600 hover:text-rose-800 dark:text-slate-300 dark:hover:text-rose-200">
                        מחיקת הלוח
                      </button>
                    )}
                  </div>
                </th>
              </tr>
              {open && [...g.rows, g.blank].map((row) => <GridRow key={row.key} {...rowProps(props, g, row)} />)}
              {open && g.feeder && (
                <tr className="border-t border-slate-400 font-bold dark:border-slate-500">
                  <th scope="row" colSpan={9} className="px-2 py-2.5 text-start">
                    <span className="sticky start-2 inline-flex flex-wrap gap-x-4">
                      <span>
                        סך הכול
                        {g.subs.length > 0 && <span className="font-normal"> כולל {g.subs.join(", ")}</span>}
                        {g.incomplete > 0 && <span className="font-normal"> (בלי {g.incomplete === 1 ? "שורה אחת שלא הושלמה" : `${g.incomplete} שורות שלא הושלמו`})</span>}
                      </span>
                      <Ltr>S = {num(g.feeder.apparentKva, 1)} kVA</Ltr>
                      <Ltr>cos φ = {num(g.feeder.powerFactor, 2)}</Ltr>
                      <span>
                        {main ? "זרם" : "זרם בהזנה ללוח"} <Ltr>{num(g.feeder.current, 0)} A</Ltr>
                      </span>
                    </span>
                  </th>
                  <td className={computedCell}>{num(g.feeder.demandKw, 1)}</td>
                  <td className={computedCell}>{num(g.feeder.demandKvar, 1)}</td>
                  <td colSpan={compact ? 1 : 2} />
                </tr>
              )}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

interface RowProps {
  store: ProjectStore;
  row: DraftRow;
  ghost: boolean;
  ask: boolean;
  explained: boolean;
  verdict: LayoutProps["verdict"];
  compact: boolean;
  paste: LayoutProps["paste"];
  checkGuess: LayoutProps["checkGuess"];
  openMenu: LayoutProps["openMenu"];
}

const rowProps = (p: LayoutProps, g: Group, row: DraftRow): RowProps => ({
  store: p.store,
  row,
  ghost: row === g.blank,
  ask: p.snap.askKey === row.key,
  explained: p.explained.has(row.key),
  verdict: p.verdict?.key === row.key ? p.verdict : null,
  compact: p.compact,
  paste: p.paste,
  checkGuess: p.checkGuess,
  openMenu: p.openMenu,
});

/** Only the row that is being typed in is rendered again; the handlers do not depend on what the table holds. */
const sameRow = (a: RowProps, b: RowProps) => (a.row === b.row || (a.ghost && b.ghost && a.row.key === b.row.key)) && a.ghost === b.ghost && a.ask === b.ask && a.explained === b.explained && a.verdict === b.verdict && a.compact === b.compact && a.store === b.store;

const GridRow = memo(function GridRow({ store, row, ghost, ask, explained, verdict, compact, paste, checkGuess, openMenu }: RowProps) {
  const focus = useRowFocus(store, row);
  const { result } = checkRow(row);
  const errorId = `e-${row.key}`;
  const cell = (field: RowField) => <Cell store={store} row={row} field={field} ghost={ghost} errorId={focus.shown.includes(field) ? errorId : undefined} onFocusCell={focus.setActive} onBlurCell={focus.leaveCell} paste={paste} />;
  const border = "border-s border-slate-200 p-0 dark:border-slate-700";
  return (
    <>
      <tr data-row-of={row.key} className="border-t border-slate-200 dark:border-slate-700" onFocus={focus.onFocus} onBlur={focus.onBlur}>
        <th scope="row" className="sticky start-0 z-10 bg-white p-0 text-start font-normal dark:bg-slate-900">
          {cell("name")}
        </th>
        {COLUMNS.slice(1).map((c) => (
          <td key={c.field} className={border}>
            {cell(c.field)}
          </td>
        ))}
        <td className={computedCell}>{ghost ? "" : ask ? "?" : result ? num(result.unitCurrent, 1) : EMPTY}</td>
        <td className={computedCell}>{ghost ? "" : result ? kw(result.demandKw) : EMPTY}</td>
        <td className={computedCell}>{ghost ? "" : result ? kw(result.demandKvar) : EMPTY}</td>
        {!compact && <td className={border}>{cell("note")}</td>}
        <td className="p-0 text-center">{!ghost && <MenuButton row={row} openMenu={openMenu} />}</td>
      </tr>
      {compact && !ghost && (
        <tr data-row-of={row.key} onFocus={focus.onFocus} onBlur={focus.onBlur}>
          <td colSpan={12} className="p-0">
            <span className="flex items-start">
              <span aria-hidden className="shrink-0 py-2.5 ps-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                נימוק:
              </span>
              {cell("note")}
            </span>
          </td>
        </tr>
      )}
      {focus.message && (
        <tr>
          <td colSpan={compact ? 12 : 13} id={errorId} className={cn("px-2 pb-2 text-xs", focus.shown.length > 0 ? "font-bold text-rose-800 dark:text-rose-200" : "text-slate-600 dark:text-slate-400")}>
            <span className="sticky start-2 inline-block max-w-[calc(100vw-4rem)]">{focus.message}</span>
          </td>
        </tr>
      )}
      {(ask || explained || verdict) && result && (
        <tr>
          <td colSpan={compact ? 12 : 13} className="p-2">
            <Under row={row} result={result} ask={ask} explained={explained} verdict={verdict} checkGuess={checkGuess} />
          </td>
        </tr>
      )}
    </>
  );
}, sameRow);

function MenuButton({ row, openMenu }: { row: DraftRow; openMenu: LayoutProps["openMenu"] }) {
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`פעולות: ${row.name.trim() || row.id}`} onClick={(e) => openMenu(row.key, e.currentTarget)} className="grid min-h-10 w-full min-w-10 place-items-center text-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
      <span aria-hidden>⋯</span>
    </button>
  );
}

function Chevron({ open, name, onClick }: { open: boolean; name: string; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={open} aria-label={`שורות הלוח: ${name}`} onClick={onClick} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-slate-200 lg:size-10 dark:hover:bg-slate-700">
      <span aria-hidden className={cn("transition-transform motion-reduce:transition-none", !open && "rotate-90")}>
        ▾
      </span>
    </button>
  );
}

function PanelName({ store, panel, className }: { store: ProjectStore; panel: ProjectPanel; className?: string }) {
  return (
    <input
      type="text"
      autoComplete="off"
      aria-label={`שם הלוח, ${panelName(panel)}`}
      data-panel-name={panel.id}
      value={panel.name}
      maxLength={60}
      placeholder="שם הלוח, למשל ל-1 קירור"
      onChange={(e) => store.setPanel(panel.id, { name: e.target.value })}
      onBlur={() => void store.flush()}
      className={cn("h-11 min-w-0 rounded-lg bg-white px-2 text-base font-bold ring-1 ring-slate-300 outline-hidden placeholder:font-normal placeholder:text-slate-500 focus:ring-2 focus:ring-brand-600 lg:h-8 lg:text-sm dark:bg-slate-950 dark:ring-slate-600 dark:placeholder:text-slate-400 dark:focus:ring-brand-300", className)}
    />
  );
}

function FedFrom({ store, panel, panels }: { store: ProjectStore; panel: ProjectPanel; panels: readonly ProjectPanel[] }) {
  return (
    <label className="flex items-center gap-1.5 text-sm">
      מוזן מ:
      <select
        value={panel.fedFrom ?? ""}
        onChange={(e) => store.setPanel(panel.id, { fedFrom: e.target.value || null })}
        className="h-11 max-w-44 rounded-lg bg-white px-2 text-base ring-1 ring-slate-300 lg:h-8 lg:text-sm dark:bg-slate-950 dark:ring-slate-600"
      >
        <option value="">הלוח הראשי</option>
        {panels
          .filter((p) => canFeedFrom(panels, panel.id, p.id))
          .map((p) => (
            <option key={p.id} value={p.id}>
              {panelName(p)}
            </option>
          ))}
      </select>
    </label>
  );
}

/* ---------- What opens under a row ---------- */

function Under({ row, result, ask, explained, verdict, checkGuess }: { row: DraftRow; result: LoadRowResult; ask: boolean; explained: boolean; verdict: LayoutProps["verdict"]; checkGuess: LayoutProps["checkGuess"] }) {
  const [guess, setGuess] = useState("");
  const load = checkRow(row).load!;
  const value = toNumber(guess);
  const check = () => Number.isFinite(value) && checkGuess(row, value);
  return (
    <div className="sticky start-2 max-w-3xl space-y-2 rounded-xl bg-brand-50 p-3 text-sm ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
      {ask && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label htmlFor={`g-${row.key}`} className="font-semibold">
            השורה הראשונה מלאה. חשבו בעצמכם: מה הזרם הנקוב של יחידה אחת, ב-<Ltr>A</Ltr>?
          </label>
          <span className="flex items-center gap-2">
            <input
              id={`g-${row.key}`}
              data-guess
              type="text"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              enterKeyHint="done"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                check();
              }}
              className="h-11 w-24 rounded-lg bg-white px-2 font-mono text-base ring-1 ring-control dark:bg-slate-950 dark:ring-control-dark"
            />
            <button type="button" disabled={!Number.isFinite(value)} onClick={check} className={buttonClass("primary", "min-h-11")}>
              בדיקה
            </button>
            <button type="button" onClick={() => checkGuess(row, null)} className={linkButton}>
              הצגת התוצאה
            </button>
          </span>
        </div>
      )}
      {verdict && <p role="status" className={cn("font-bold", verdict.ok ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200")}>{verdict.text}</p>}
      {explained && !ask && <Worked load={load} result={result} />}
    </div>
  );
}

/** The calculation of a row with its own numbers in place, so the learner can repeat it with a pocket calculator. */
function Worked({ load, result }: { load: ProjectLoad; result: LoadRowResult }) {
  const three = load.phases === 3;
  const p = `${load.quantity} · ${plain(load.ratedPowerKw)} / ${plain(load.efficiency)} · ${plain(load.demandFactor)}`;
  const lines: [ReactNode, string, string, string][] = [
    ["זרם נקוב ליחידה", three ? "P / (√3 · U · η · cos φ)" : "P / (U · η · cos φ)", `${plain(load.ratedPowerKw)} / (${three ? "1.732 · 0.4" : "0.23"} · ${plain(load.efficiency)} · ${plain(load.powerFactor)})`, `${num(result.unitCurrent, 1)} A`],
    ["הספק פעיל בביקוש", "n · P / η · kd", p, `${kw(result.demandKw)} kW`],
    ["הספק היגבי בביקוש", "Pd · tan φ", `${p} · ${num(Math.sqrt(1 - load.powerFactor ** 2) / load.powerFactor, 4)}`, `${kw(result.demandKvar)} kvar`],
  ];
  return (
    <div className="space-y-1.5">
      {lines.map(([label, formula, numbers, answer], i) => (
        <div key={i}>
          <p className="font-semibold">{label}</p>
          <p dir="ltr" className="font-mono text-xs leading-relaxed">
            {formula} = {numbers} = <strong>{answer}</strong>
          </p>
        </div>
      ))}
      {load.kind === "vfd" && <p>{VFD_NOTE}</p>}
    </div>
  );
}

/** Row actions, in the browser's top layer so that a scrolling table cannot cut them off. */
function RowMenu({
  anchor,
  row,
  panels,
  explained,
  canExplain,
  onClose,
  onExplain,
  onDuplicate,
  onMove,
  onDelete,
}: {
  anchor: HTMLElement;
  row: DraftRow;
  panels: readonly ProjectPanel[];
  explained: boolean;
  canExplain: boolean;
  onClose: () => void;
  onExplain: () => void;
  onDuplicate: () => void;
  onMove: (panel: string) => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [at] = useState(() => {
    const r = anchor.getBoundingClientRect();
    const height = 304;
    return { left: Math.max(8, Math.min(r.left, window.innerWidth - 264)), top: r.bottom + height > window.innerHeight ? Math.max(8, r.top - height) : r.bottom + 4 };
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Missing before Safari 17: the menu is then an ordinary fixed box.
    el.showPopover?.();
    el.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    const closed = (e: Event) => {
      if ((e as ToggleEvent).newState === "closed") onClose();
    };
    el.addEventListener("toggle", closed);
    return () => el.removeEventListener("toggle", closed);
    // open once per row
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [target, setTarget] = useState(row.panel);
  const run = (action: () => void) => () => {
    onClose();
    anchor.focus();
    action();
  };
  const item = "flex min-h-11 w-full items-center rounded-lg px-3 text-start text-sm font-semibold hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800";
  return (
    <div
      ref={ref}
      popover="auto"
      role="dialog"
      aria-label={`פעולות: ${row.name.trim() || row.id}`}
      style={{ left: at.left, top: at.top, right: "auto", bottom: "auto" }}
      className="lesson-widget fixed m-0 w-64 rounded-xl bg-white p-1.5 text-slate-900 shadow-xl ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-600"
    >
      <p className="px-3 py-1 text-xs text-slate-600 dark:text-slate-400">
        שורה <Ltr>{row.id}</Ltr>
      </p>
      <button type="button" disabled={!canExplain} onClick={run(onExplain)} className={item}>
        {explained ? "הסתרת החישוב" : "איך זה חושב?"}
      </button>
      <button type="button" onClick={run(onDuplicate)} className={item}>
        שכפול
      </button>
      {panels.length > 1 && (
        <div className="flex items-end gap-1 px-3 py-1.5">
        <label className="block min-w-0 flex-1 text-sm font-semibold">
          העברה ללוח
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1 h-11 w-full rounded-lg bg-white px-2 text-base font-normal ring-1 ring-control dark:bg-slate-950 dark:ring-control-dark">
            {panels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === MAIN_BOARD_ID ? MAIN_GROUP : panelName(p)}
              </option>
            ))}
          </select>
        </label>
          <button type="button" disabled={target === row.panel} onClick={run(() => onMove(target))} className={linkButton}>
            העברה
          </button>
        </div>
      )}
      <button type="button" onClick={run(onDelete)} className={cn(item, "text-rose-800 dark:text-rose-200")}>
        מחיקה
      </button>
      {/* Safari on iOS before 18.3 does not close a popover on a tap outside it. */}
      <button type="button" onClick={run(() => {})} className={cn(item, "border-t border-slate-200 lg:hidden dark:border-slate-700")}>
        סגירה
      </button>
    </div>
  );
}

/* ---------- Phones and tablets ---------- */

function Cards({ notice, noticeAt, ...props }: LayoutProps & { notice: ReactNode; noticeAt: string | undefined }) {
  const { store, snap, groups, closed, toggle, removePanel, focusSoon } = props;
  const [open, setOpen] = useState<string | null>(null);
  const show = (key: string | null, field: RowField = "name") => {
    setOpen(key);
    if (key) focusSoon(`[data-row="${key}"][data-col="${field}"]`);
  };
  return (
    <div className="space-y-4 lg:hidden">
      {groups.map((g) => {
        const main = g.panel.id === MAIN_BOARD_ID;
        const shown = !closed.has(g.panel.id);
        const rows = [...g.rows, g.blank];
        return (
          <Fragment key={g.panel.id}>
            {noticeAt === g.panel.id && notice}
            <section data-panel-group={g.panel.id} aria-label={main ? MAIN_GROUP : panelName(g.panel)} className="overflow-hidden rounded-(--radius-card) bg-white ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
              <div className="space-y-1.5 bg-slate-100 p-2 dark:bg-slate-800">
                <div className="flex items-center gap-1">
                  <Chevron open={shown} name={main ? MAIN_GROUP : panelName(g.panel)} onClick={() => toggle(g.panel.id)} />
                  {main ? <span className="min-w-0 flex-1 text-sm font-bold">{MAIN_GROUP}, רק אם יש</span> : <PanelName store={store} panel={g.panel} className="flex-1" />}
                </div>
                {(shown || g.feeder) && (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 px-2">
                    {shown && !main ? <FedFrom store={store} panel={g.panel} panels={snap.table.panels} /> : <span className="text-sm">{g.rows.length === 1 ? "שורה אחת" : `${g.rows.length} שורות`}</span>}
                    {g.feeder && (
                      <span className="text-sm">
                        {main ? "זרם" : "בהזנה"} <Ltr className="font-mono text-base font-bold">{num(g.feeder.current, 0)} A</Ltr>
                      </span>
                    )}
                  </div>
                )}
              </div>
              {shown && (
                <>
                  <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                    {rows.map((row, i) => (
                      <Fragment key={row.key}>
                        {noticeAt === row.key && <li className="p-2">{notice}</li>}
                        <CardRow {...rowProps(props, g, row)} open={open === row.key} onOpen={show} next={rows[i + 1]?.key ?? null} />
                      </Fragment>
                    ))}
                  </ul>
                  {g.feeder && (
                    <div className="space-y-0.5 border-t border-slate-400 bg-brand-50 px-3 py-2 text-sm dark:border-slate-500 dark:bg-brand-950/50">
                      <p className="font-bold">
                        סך הכול
                        {g.subs.length > 0 && <span className="font-normal"> כולל {g.subs.join(", ")}</span>}
                        {g.incomplete > 0 && <span className="font-normal"> (בלי {g.incomplete === 1 ? "שורה אחת שלא הושלמה" : `${g.incomplete} שורות שלא הושלמו`})</span>}
                      </p>
                      <p className="flex flex-wrap gap-x-3 font-mono">
                        <Ltr>{num(g.feeder.demandKw, 1)} kW</Ltr>
                        <Ltr>{num(g.feeder.demandKvar, 1)} kvar</Ltr>
                        <Ltr>{num(g.feeder.apparentKva, 1)} kVA</Ltr>
                        <Ltr>cos φ {num(g.feeder.powerFactor, 2)}</Ltr>
                      </p>
                    </div>
                  )}
                  {!main && (
                    <div className="border-t border-slate-200 px-1 text-end dark:border-slate-700">
                      <button type="button" onClick={() => removePanel(g.panel)} className="min-h-11 px-3 text-sm text-slate-600 dark:text-slate-300">
                        מחיקת הלוח
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </Fragment>
        );
      })}
      {noticeAt === "end" && notice}
    </div>
  );
}

/** A short message in the flow of the page, next to what it is about, so that it hides nothing. It stays until the next change. */
function Notice({ toast, onUndo, onClose }: { toast: Toast; onUndo: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // After the focus has moved, which can scroll the page.
    const id = setTimeout(() => ref.current?.scrollIntoView({ block: "nearest" }), 60);
    return () => clearTimeout(id);
  }, []);
  useLayoutEffect(
    () => () => {
      // Typing ends the message above the field: keep the field where it is on the screen.
      const field = document.activeElement;
      if (!field || !isText(field)) return;
      const top = field.getBoundingClientRect().top;
      queueMicrotask(() => field.isConnected && window.scrollBy(0, field.getBoundingClientRect().top - top));
    },
    [],
  );
  return (
    <div ref={ref} data-notice className="flex items-center gap-1 rounded-xl bg-slate-900 ps-4 pe-1 text-sm font-semibold text-white lg:hidden dark:bg-slate-100 dark:text-slate-900">
      <p className="min-w-0 flex-1 py-3">{toast.text}</p>
      {toast.undo && (
        <button type="button" onClick={onUndo} className="min-h-11 px-3 text-spark-300 underline dark:text-brand-800">
          ביטול
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="סגירת ההודעה" className="grid size-11 shrink-0 place-items-center">
        <span aria-hidden>✕</span>
      </button>
    </div>
  );
}

const PHONE_FIELDS: { field: RowField; label: ReactNode; className?: string }[] = [
  { field: "name", label: "שם הצרכן", className: "col-span-3" },
  { field: "kind", label: "סוג", className: "col-span-3" },
  { field: "quantity", label: "כמות" },
  { field: "ratedPowerKw", label: <>הספק, <Ltr>kW</Ltr></> },
  { field: "efficiency", label: "נצילות" },
  { field: "powerFactor", label: <Ltr>cos φ</Ltr> },
  { field: "demandFactor", label: "מקדם ביקוש" },
  { field: "phases", label: "מופעים" },
  { field: "note", label: "נימוק למקדם הביקוש", className: "col-span-3" },
];

function CardRow({ store, row, ghost, ask, explained, verdict, paste, checkGuess, openMenu, open, onOpen, next }: RowProps & { open: boolean; onOpen: (key: string | null, field?: RowField) => void; next: string | null }) {
  const focus = useRowFocus(store, row);
  const { result, missing, errors } = checkRow(row);
  const errorId = `m-${row.key}`;
  if (!open) {
    const bad = Object.keys(errors).length;
    return (
      <li>
        <button type="button" data-open-row={row.key} aria-expanded={false} onClick={() => onOpen(row.key)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-start">
          {ghost ? (
            <span className="font-semibold text-brand-700 dark:text-brand-300">+ צרכן</span>
          ) : (
            <>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{row.name.trim() || "צרכן בלי שם"}</span>
                {!result && <span className={cn("block text-xs", bad ? "font-bold text-rose-800 dark:text-rose-200" : "text-slate-600 dark:text-slate-400")}>{bad ? "יש ערך לתיקון" : `חסר: ${missing.map((f) => FIELD_LABELS[f]).join(", ")}`}</span>}
                {result && row.note.trim() === "" && <span className="block text-xs font-semibold text-amber-800 dark:text-amber-200">חסר נימוק למקדם</span>}
              </span>
              <span className="flex shrink-0 flex-col items-end font-mono text-sm">
                <Ltr className="font-bold">{result ? kw(result.demandKw) : EMPTY} kW</Ltr>
                <Ltr className="text-xs">{ask ? "?" : result ? num(result.unitCurrent, 1) : EMPTY} A</Ltr>
              </span>
            </>
          )}
        </button>
      </li>
    );
  }
  return (
    <li
      data-row-of={row.key}
      className="space-y-3 border-s-4 border-brand-600 p-3 dark:border-brand-300"
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      onKeyDown={(e) => {
        const el = e.target as HTMLElement;
        if (e.key !== "Enter" || !el.dataset.col || !isText(el)) return;
        e.preventDefault();
        const fields = [...e.currentTarget.querySelectorAll<HTMLElement>("input[data-col], textarea[data-col]")];
        const following = fields[fields.indexOf(el) + 1];
        const guess = e.currentTarget.querySelector<HTMLElement>("[data-guess]");
        if (following) following.focus();
        else if (guess) guess.focus();
        else if (next) onOpen(next);
        else el.blur();
      }}
    >
      <div className="grid grid-cols-3 gap-x-2 gap-y-3">
        {PHONE_FIELDS.map((f) => (
          <div key={f.field} className={f.className}>
            <label htmlFor={`${row.key}-${f.field}`} className="mb-1 block text-xs font-semibold">
              {f.label}
            </label>
            <Cell
              id={`${row.key}-${f.field}`}
              store={store}
              row={row}
              field={f.field}
              ghost={ghost}
              errorId={focus.shown.includes(f.field) ? errorId : undefined}
              onFocusCell={focus.setActive} onBlurCell={focus.leaveCell}
              paste={paste}
              className={cn("min-h-11 rounded-lg", f.field !== "name" && f.field !== "note" && "h-11", !focus.shown.includes(f.field) && "bg-white ring-1 ring-control focus:ring-2 dark:bg-slate-950 dark:ring-control-dark")}
            />
          </div>
        ))}
      </div>
      {focus.shown.length > 0 && (
        <p id={errorId} className="text-sm font-bold text-rose-800 dark:text-rose-200">
          {focus.message}
        </p>
      )}
      <p className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-brand-50 px-3 py-2 font-mono text-sm font-bold dark:bg-brand-950/50">
        <Ltr>{ask ? "?" : result ? num(result.unitCurrent, 1) : EMPTY} A</Ltr>
        <Ltr>{result ? kw(result.demandKw) : EMPTY} kW</Ltr>
        <Ltr>{result ? kw(result.demandKvar) : EMPTY} kvar</Ltr>
      </p>
      {(ask || explained || verdict) && result && <Under row={row} result={result} ask={ask} explained={explained} verdict={verdict} checkGuess={checkGuess} />}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onOpen(null)} className={linkButton}>
          סגירת השורה
        </button>
        {!ghost && next && (
          <button type="button" data-next-row onClick={() => onOpen(next)} className={buttonClass("secondary", "min-h-11")}>
            לצרכן הבא
          </button>
        )}
        {!ghost && (
          <span className="w-12">
            <MenuButton row={row} openMenu={openMenu} />
          </span>
        )}
      </div>
    </li>
  );
}

/* ---------- The whole installation ---------- */

function Installation({ store, snap }: { store: ProjectStore; snap: ProjectSnapshot }) {
  const { table, live } = snap;
  const [touched, setTouched] = useState(false);
  const results = resultsOf(live.loads, table.rows);
  if (results.length === 0) return null;
  const ks = simultaneityOf(table);
  const sum = summarizeLoads(results);
  const main = ks === null ? null : summarizeLoads(results, { simultaneity: ks });
  const field = "h-11 w-full rounded-lg bg-white px-2 text-base ring-1 ring-control outline-hidden focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark dark:focus:ring-brand-300";
  const bad = touched && ks === null;
  return (
    <section aria-label="כל המתקן" className="space-y-3 rounded-(--radius-card) bg-white p-4 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h3 className="font-bold">כל המתקן</h3>
        <span className="text-sm">
          סכום הלוחות: <Ltr className="font-mono font-bold">{num(sum.demandKw, 1)} kW</Ltr>, <Ltr className="font-mono font-bold">{num(sum.demandKvar, 1)} kvar</Ltr>
        </span>
        <span className="text-sm">
          הספק מותקן: <Ltr className="font-mono">{num(sum.installedKw, 1)} kW</Ltr>
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
        <label className="block text-sm font-semibold">
          מקדם בו־זמניות
          <input
            type="text"
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            value={table.simultaneity}
            aria-invalid={bad ? true : undefined}
            aria-describedby="ks-hint"
            onChange={(e) => store.setSimultaneity({ simultaneity: e.target.value })}
            onBlur={() => {
              setTouched(true);
              void store.flush();
            }}
            className={cn(field, "mt-1 font-mono", bad && badCell)}
          />
        </label>
        <label className="block text-sm font-semibold">
          נימוק למקדם הבו־זמניות
          <input
            type="text"
            autoComplete="off"
            maxLength={300}
            value={table.simultaneityNote}
            onChange={(e) => store.setSimultaneity({ simultaneityNote: e.target.value })}
            onBlur={() => void store.flush()}
            className={cn(field, "mt-1 font-normal")}
          />
        </label>
      </div>
      <p id="ks-hint" className={cn("text-xs", bad ? "font-bold text-rose-800 dark:text-rose-200" : "text-slate-600 dark:text-slate-400")}>
        {bad ? "המקדם צריך להיות מספר בין 0 ל-1, למשל 0.85." : "1 פירושו שכל הלוחות בשיא באותה שעה. בנימוק כותבים אילו לוחות לא, ולמה."}
      </p>
      <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl bg-slate-900 px-4 py-3 text-white dark:bg-slate-800">
        <span className="text-sm font-semibold">בהזנה הראשית</span>
        {main ? (
          <span className="flex flex-wrap items-baseline gap-x-5 font-mono">
            <Ltr>{num(main.demandKw, 1)} kW</Ltr>
            <Ltr>{num(main.demandKvar, 1)} kvar</Ltr>
            <Ltr>{num(main.apparentKva, 1)} kVA</Ltr>
            <Ltr className="text-lg font-bold">{num(main.current, 0)} A</Ltr>
          </span>
        ) : (
          EMPTY
        )}
      </p>
      <p className="text-xs text-slate-600 dark:text-slate-400">הזרם מחושב בהנחה שהעומסים החד־מופעיים מחולקים שווה בין שלושת המופעים.</p>
    </section>
  );
}

/** The whole table for the project book, as HTML for a word processor and as tab-separated text. */
function tableForBook(snap: ProjectSnapshot, groups: Group[]): { html: string; text: string } {
  const header = ["מזהה", "צרכן", "כמות", "הספק נקוב ליחידה (kW)", "נצילות", "cos φ", "מקדם ביקוש", "זרם נקוב ליחידה (A)", "P ביקוש (kW)", "Q ביקוש (kvar)", "נימוק למקדם הביקוש"];
  const wideRow = (label: string, p: string, q: string, note = "") => ["", label, "", "", "", "", "", "", p, q, note];
  const lines: { cells: string[]; bold: boolean }[] = [{ cells: header, bold: true }];
  for (const g of groups) {
    const rows = g.rows.flatMap((r) => {
      const { load, result } = checkRow(r);
      return load && result ? [{ load, result }] : [];
    });
    if (!g.feeder) continue;
    const name = g.panel.id === MAIN_BOARD_ID ? MAIN_GROUP : panelName(g.panel);
    lines.push({ cells: wideRow(name, "", ""), bold: true });
    for (const { load, result } of rows) {
      lines.push({ cells: [load.id, load.name, String(load.quantity), plain(load.ratedPowerKw), plain(load.efficiency), plain(load.powerFactor), plain(load.demandFactor), num(result.unitCurrent, 1), kw(result.demandKw), kw(result.demandKvar), load.note], bold: false });
    }
    lines.push({
      cells: wideRow(`סך הכול ${name}${g.subs.length > 0 ? `, כולל ${g.subs.join(", ")}` : ""}`, num(g.feeder.demandKw, 1), num(g.feeder.demandKvar, 1), `S = ${num(g.feeder.apparentKva, 1)} kVA, I = ${num(g.feeder.current, 0)} A`),
      bold: true,
    });
  }
  const main = summarizeLoads(resultsOf(snap.live.loads, snap.table.rows), { simultaneity: snap.live.simultaneity });
  lines.push({ cells: wideRow(`כל המתקן, מקדם בו־זמניות ${plain(snap.live.simultaneity)}`, num(main.demandKw, 1), num(main.demandKvar, 1), `S = ${num(main.apparentKva, 1)} kVA, I = ${num(main.current, 0)} A. ${snap.live.simultaneityNote}`), bold: true });
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const html = `<table dir="rtl" border="1"><tbody>${lines.map(({ cells, bold }) => `<tr>${cells.map((c) => (bold ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join("")}</tr>`).join("")}</tbody></table>`;
  return { html, text: lines.map((l) => l.cells.join("\t")).join("\n") };
}

