"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { loadRow, roundTo, summarizeLoads, type LoadRowResult } from "@electricademy/calc";
import { buttonClass, Card, cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { diagnoseCurrentGuess } from "@/lib/circuitCard";
import { saveLoadTable } from "@/lib/projectFileActions";
import {
  canFeedFrom,
  exampleProjectFile,
  LOAD_KIND_LABELS,
  LOAD_KINDS,
  loadSchema,
  MAIN_BOARD_ID,
  nextLoadId,
  nextPanelId,
  panelLoads,
  subPanelIds,
  type ProjectFileData,
  type ProjectFileState,
  type ProjectLoad,
  type ProjectPanel,
} from "@/lib/projectFile";
import { Figure, Ltr, SelectField, TextField, toNumber } from "./fields";
import { num, plain } from "./format";

/**
 * The load table of the learner's project (unit 1 of the final-project course).
 * Phones get a list of rows and a bottom sheet to edit one row; wider screens get the full table.
 * "My project" is saved to the account; the example facility is a sandbox that is never saved or exported.
 * A panel's feeder carries its own rows and those of the panels fed from it.
 */

type Mode = "mine" | "example";
type NumericField = "quantity" | "ratedPowerKw" | "efficiency" | "powerFactor" | "demandFactor";
type FieldKey = keyof ProjectLoad;

interface Draft extends Omit<ProjectLoad, NumericField> {
  /** The row's id before editing; null for a row that is not in the table yet. */
  originalId: string | null;
  quantity: string;
  ratedPowerKw: string;
  efficiency: string;
  powerFactor: string;
  demandFactor: string;
}

const FIELD_LABELS: Partial<Record<FieldKey, string>> = {
  name: "שם הצרכן",
  quantity: "כמות",
  ratedPowerKw: "הספק נקוב",
  efficiency: "נצילות",
  powerFactor: "cos φ",
  demandFactor: "מקדם ביקוש",
  note: "נימוק",
};

function toDraft(load: ProjectLoad): Draft {
  return {
    ...load,
    originalId: load.id,
    quantity: String(load.quantity),
    ratedPowerKw: plain(load.ratedPowerKw),
    efficiency: plain(load.efficiency),
    powerFactor: plain(load.powerFactor),
    demandFactor: plain(load.demandFactor),
  };
}

function newDraft(panel: string, loads: readonly ProjectLoad[]): Draft {
  return {
    id: nextLoadId(panel, loads),
    originalId: null,
    panel,
    name: "",
    kind: "motor",
    quantity: "1",
    ratedPowerKw: "",
    efficiency: "",
    powerFactor: "",
    demandFactor: "",
    phases: 3,
    start: null,
    note: "",
  };
}

/** Efficiency is often read off a nameplate as a percentage: "94.5" or "94.5%" is taken as 0.945. */
function parseEfficiency(text: string): number {
  const n = toNumber(text.replace("%", ""));
  return n > 1 && n <= 100 ? n / 100 : n;
}

function parseDraft(d: Draft): { load: ProjectLoad | null; errors: Partial<Record<FieldKey, string>> } {
  const parsed = loadSchema.safeParse({
    id: d.id,
    panel: d.panel,
    name: d.name,
    kind: d.kind,
    quantity: toNumber(d.quantity),
    ratedPowerKw: toNumber(d.ratedPowerKw),
    efficiency: parseEfficiency(d.efficiency),
    powerFactor: toNumber(d.powerFactor),
    demandFactor: toNumber(d.demandFactor),
    phases: d.phases,
    start: d.start,
    note: d.note,
  });
  if (parsed.success) return { load: parsed.data, errors: {} };
  const errors: Partial<Record<FieldKey, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as FieldKey | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { load: null, errors };
}

function safeRow(load: ProjectLoad): LoadRowResult | null {
  try {
    return loadRow(load);
  } catch {
    return null;
  }
}

const rowsOf = (loads: readonly ProjectLoad[]) => loads.flatMap((l) => safeRow(l) ?? []);
const rowCount = (n: number) => (n === 1 ? "שורה אחת" : `${n} שורות`);

export function LoadTable({ initial, signedIn, loginHref }: { initial: ProjectFileState; signedIn: boolean; loginHref: string }) {
  const [mode, setMode] = useState<Mode>("mine");
  const [mine, setMine] = useState<ProjectFileState>(initial);
  const [example, setExample] = useState<ProjectFileData>(() => exampleProjectFile());
  const data = mode === "mine" ? mine.data : example;
  const [panelByMode, setPanelByMode] = useState<Record<Mode, string>>({ mine: initial.data.panels[0]!.id, example: "1" });
  const panelId = data.panels.some((p) => p.id === panelByMode[mode]) ? panelByMode[mode] : data.panels[0]!.id;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [panelSheet, setPanelSheet] = useState(false);
  const [status, setStatus] = useState("");
  /** Why the last save failed; shown inside the open sheet, where the learner is. */
  const [saveError, setSaveError] = useState("");
  const [addingPanel, setAddingPanel] = useState(false);
  const [newPanelName, setNewPanelName] = useState("");
  const [pending, startTransition] = useTransition();

  const panel = data.panels.find((p) => p.id === panelId)!;
  const isMain = panelId === MAIN_BOARD_ID;
  const ownLoads = useMemo(() => data.loads.filter((l) => l.panel === panelId), [data.loads, panelId]);
  const own = ownLoads.map((load) => ({ load, row: safeRow(load) }));
  const subPanels = isMain ? [] : subPanelIds(data.panels, panelId).map((id) => data.panels.find((p) => p.id === id)!);
  const ownSum = summarizeLoads(rowsOf(ownLoads));
  // What the panel's feeder carries: its own rows and the rows of every panel fed from it.
  const feederSum = isMain ? ownSum : summarizeLoads(rowsOf(panelLoads(data, panelId, true)));
  const total = summarizeLoads(rowsOf(data.loads));
  const main = summarizeLoads(rowsOf(data.loads), { simultaneity: data.simultaneity });
  const hasRows = data.loads.length > 0;

  /** Applies a change: the sandbox keeps it in memory; the learner's own table is saved to the account when signed in. */
  function commit(next: ProjectFileData, done?: () => void) {
    if (mode === "example") {
      setExample(next);
      done?.();
      return;
    }
    const previous = mine;
    setMine({ data: next, revision: previous.revision });
    if (!signedIn) {
      setStatus("השינוי נשמר בדף הזה בלבד. כדי לשמור אותו בתיק צריך להתחבר.");
      done?.();
      return;
    }
    setSaveError("");
    startTransition(async () => {
      const result = await saveLoadTable({
        baseRevision: previous.revision,
        panels: next.panels,
        loads: next.loads,
        simultaneity: next.simultaneity,
        simultaneityNote: next.simultaneityNote,
      });
      if (result.ok) {
        setMine(result.state);
        setStatus("נשמר בתיק הפרויקט.");
        done?.();
      } else {
        setMine(result.state ?? previous);
        setStatus(result.message);
        setSaveError(result.error === "conflict" ? `${result.message} לחיצה נוספת על שמירה תשמור את מה שהקלדתם כאן מעל המצב הזה.` : result.message);
      }
    });
  }

  /** Puts an edited or new row into the table. A row moved to another panel gets that panel's next id. */
  function withRow(loads: readonly ProjectLoad[], load: ProjectLoad, originalId: string | null): { loads: ProjectLoad[]; saved: ProjectLoad } {
    const original = originalId === null ? undefined : loads.find((l) => l.id === originalId);
    if (!original) {
      const saved = { ...load, id: nextLoadId(load.panel, loads) };
      return { loads: [...loads, saved], saved };
    }
    const saved = original.panel === load.panel ? { ...load, id: original.id } : { ...load, id: nextLoadId(load.panel, loads.filter((l) => l.id !== original.id)) };
    return { loads: loads.map((l) => (l.id === original.id ? saved : l)), saved };
  }

  function saveDraft(load: ProjectLoad, originalId: string | null, andNext: boolean) {
    const { loads, saved } = withRow(data.loads, load, originalId);
    commit({ ...data, loads }, () => {
      setPanelByMode((p) => ({ ...p, [mode]: saved.panel }));
      if (!andNext) return setDraft(null);
      const rows = loads.filter((l) => l.panel === saved.panel);
      const following = rows[rows.findIndex((l) => l.id === saved.id) + 1];
      setDraft(following ? toDraft(following) : newDraft(saved.panel, loads));
    });
  }

  function duplicate(load: ProjectLoad, originalId: string | null) {
    // Keep what was typed in the row being copied, then open the copy.
    const { loads, saved } = withRow(data.loads, load, originalId);
    commit({ ...data, loads }, () => setDraft({ ...toDraft(saved), id: nextLoadId(saved.panel, loads), originalId: null, name: "" }));
  }

  function deleteLoad(id: string) {
    commit({ ...data, loads: data.loads.filter((l) => l.id !== id) }, () => setDraft(null));
  }

  function addPanel() {
    const name = newPanelName.trim();
    if (!name) return;
    const id = nextPanelId(data.panels);
    commit({ ...data, panels: [...data.panels, { id, name, fedFrom: null }] }, () => {
      setPanelByMode((p) => ({ ...p, [mode]: id }));
      setAddingPanel(false);
      setNewPanelName("");
    });
  }

  function savePanel(next: ProjectPanel) {
    commit({ ...data, panels: data.panels.map((p) => (p.id === next.id ? next : p)) }, () => setPanelSheet(false));
  }

  function deletePanel(id: string) {
    commit({ ...data, panels: data.panels.filter((p) => p.id !== id) }, () => {
      setPanelSheet(false);
      setPanelByMode((p) => ({ ...p, [mode]: MAIN_BOARD_ID }));
    });
  }

  async function copyTable() {
    const header = ["מזהה", "צרכן", "כמות", "הספק נקוב ליחידה (kW)", "נצילות", "cos φ", "מקדם ביקוש", "זרם נקוב ליחידה (A)", "P ביקוש (kW)", "Q ביקוש (kvar)", "נימוק למקדם הביקוש"];
    const rows = own.map(({ load, row }) => [
      load.id,
      load.name,
      String(load.quantity),
      plain(load.ratedPowerKw),
      plain(load.efficiency),
      plain(load.powerFactor),
      plain(load.demandFactor),
      row ? num(row.unitCurrent, 1) : "",
      row ? num(roundTo(row.demandKw, 1), 1) : "",
      row ? num(roundTo(row.demandKvar, 1), 1) : "",
      load.note,
    ]);
    rows.push(["", "סך הכול", "", "", "", "", "", "", num(ownSum.demandKw, 1), num(ownSum.demandKvar, 1), ""]);
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const html = `<table dir="rtl" border="1"><thead><tr>${header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
    const text = [header, ...rows].map((r) => r.join("\t")).join("\n");
    try {
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setStatus(`הטבלה של ${panel.name} הועתקה. הדביקו אותה בספר הפרויקט.`);
    } catch {
      setStatus("ההעתקה לא הצליחה בדפדפן הזה. אפשר להשתמש בגרסה להדפסה שבתיק הפרויקט.");
    }
  }

  return (
    <section id="load-table" className="lesson-widget my-8 scroll-mt-20 space-y-4" aria-label="טבלת העומסים">
      <div role="group" aria-label="איזו טבלה מוצגת" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(["mine", "example"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setStatus("");
            }}
            className={cn(
              "min-h-11 rounded-lg px-3 text-sm font-semibold",
              mode === m ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100" : "text-slate-700 dark:text-slate-300",
            )}
          >
            {m === "mine" ? "הפרויקט שלי" : "מפעל הדוגמה"}
          </button>
        ))}
      </div>

      {mode === "example" ? (
        <p className="rounded-xl bg-brand-50 p-3 text-sm ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
          ארגז חול: אפשר לשנות כאן כל מספר ולראות מה קורה. השינויים לא נשמרים ולא נכנסים לספר שלכם.
        </p>
      ) : (
        !signedIn && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900">
            אתם לא מחוברים, ולכן הטבלה תישמר רק עד שתסגרו את הדף.{" "}
            <Link href={loginHref} className="font-semibold text-brand-700 underline dark:text-brand-300">
              התחברות
            </Link>
          </p>
        )
      )}

      <div role="region" aria-label="בחירת לוח" tabIndex={0} className="-mx-1 overflow-x-auto px-1 py-1">
        <div className="flex w-max gap-2">
          {data.panels.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === panelId}
              onClick={() => setPanelByMode((s) => ({ ...s, [mode]: p.id }))}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm font-semibold whitespace-nowrap",
                p.id === panelId
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700",
              )}
            >
              {p.name}
            </button>
          ))}
          {!addingPanel && (
            <button type="button" onClick={() => setAddingPanel(true)} className="min-h-11 rounded-full px-4 text-sm font-semibold whitespace-nowrap text-brand-700 ring-1 ring-brand-300 dark:text-brand-300 dark:ring-brand-800">
              + לוח חדש
            </button>
          )}
        </div>
      </div>

      {addingPanel && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addPanel();
          }}
        >
          <TextField label="שם הלוח החדש" value={newPanelName} onChange={setNewPanelName} numeric={false} placeholder="למשל: ל-1 קירור" className="min-w-0 flex-1" autoFocus />
          <button type="submit" disabled={pending || !newPanelName.trim()} className={buttonClass("primary", "min-h-11")}>
            הוספה
          </button>
          <button type="button" onClick={() => setAddingPanel(false)} className={buttonClass("ghost", "min-h-11")}>
            ביטול
          </button>
        </form>
      )}

      {isMain ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">כאן רושמים רק מעגלים שיוצאים ישירות מהלוח הראשי. לכל לוח אחר פותחים לוח משלו, בכפתור &quot;+ לוח חדש&quot;.</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-400">
          <span>
            מוזן מ: <strong className="text-slate-900 dark:text-slate-100">{panel.fedFrom ? data.panels.find((p) => p.id === panel.fedFrom)?.name : "הלוח הראשי"}</strong>
          </span>
          <button type="button" onClick={() => setPanelSheet(true)} className="min-h-11 font-semibold text-brand-700 dark:text-brand-300">
            עריכת הלוח
          </button>
        </div>
      )}

      {hasRows && (
        <Card className="space-y-3">
          <h3 className="font-bold">{isMain ? "סיכום: המעגלים הישירים" : `סיכום הלוח: ${panel.name}`}</h3>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
            <Figure label={<><Ltr>P</Ltr> ביקוש</>} value={`${num(feederSum.demandKw, 1)} kW`} />
            <Figure label={<><Ltr>Q</Ltr> ביקוש</>} value={`${num(feederSum.demandKvar, 1)} kvar`} />
            <Figure label={<>הספק מדומה <Ltr>S</Ltr></>} value={`${num(feederSum.apparentKva, 1)} kVA`} />
            <Figure label={<Ltr>cos φ</Ltr>} value={feederSum.apparentKva > 0 ? num(feederSum.powerFactor, 2) : "–"} />
          </dl>
          <p className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white dark:bg-slate-800">
            <span className="text-sm font-semibold">{isMain ? "זרם המעגלים הישירים" : "זרם בהזנה ללוח"}</span>
            <Ltr className="font-mono text-lg font-bold">{num(feederSum.current, 0)} A</Ltr>
          </p>
          {subPanels.length > 0 && (
            <p className="text-sm">
              הסיכום כולל את לוחות המשנה שמוזנים מהלוח הזה: {subPanels.map((p) => p.name).join(", ")}. הצרכנים של הלוח עצמו: <Ltr className="font-bold">{num(ownSum.demandKw, 1)} kW</Ltr>.
            </p>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-400">הזרם מחושב בהנחה שהעומסים החד־מופעיים מחולקים שווה בין שלושת המופעים.</p>
        </Card>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-600 dark:text-slate-400">{own.length === 0 ? "עוד אין שורות בלוח הזה" : `${rowCount(own.length)} בלוח`}</h3>
          {mode === "mine" && own.length > 0 && (
            <button type="button" onClick={copyTable} className="min-h-11 text-sm font-semibold text-brand-700 dark:text-brand-300">
              העתקת הטבלה לספר
            </button>
          )}
        </div>

        <p role="status" aria-atomic="true" className="min-h-5 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {pending ? "שומר…" : status}
        </p>

        {own.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
            התחילו מהצרכן הגדול ביותר בלוח. כל צרכן, או קבוצה של צרכנים זהים, הוא שורה אחת.
          </p>
        )}

        {/* Phones: one card per row; tapping opens the sheet. */}
        <ul className="space-y-2 md:hidden">
          {own.map(({ load, row }) => (
            <li key={load.id}>
              <button
                type="button"
                onClick={() => setDraft(toDraft(load))}
                className="flex min-h-[72px] w-full items-center gap-3 rounded-(--radius-card) bg-white px-3 py-2.5 text-start ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <Ltr className="font-mono text-xs font-bold text-slate-600 dark:text-slate-400">{load.id}</Ltr>
                    <span className="font-bold">{load.name}</span>
                  </span>
                  <span className="block text-sm text-slate-600 dark:text-slate-400">
                    <Ltr>
                      {load.quantity} × {plain(load.ratedPowerKw)} kW
                    </Ltr>
                    {" · "}מקדם ביקוש <Ltr>{plain(load.demandFactor)}</Ltr>
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end text-sm">
                  <span>
                    ביקוש <Ltr className="font-mono font-bold">{row ? num(roundTo(row.demandKw, 1), 1) : "–"} kW</Ltr>
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    <Ltr className="font-mono">{row ? num(row.unitCurrent, 1) : "–"} A</Ltr> ליחידה
                  </span>
                </span>
                <span aria-hidden className="text-slate-500">
                  ‹
                </span>
              </button>
            </li>
          ))}
        </ul>

        {/* Wider screens: the whole table; a row's button opens the same editor. */}
        {own.length > 0 && (
          <div role="region" aria-label={`טבלת העומסים של ${panel.name}`} tabIndex={0} className="hidden overflow-x-auto rounded-(--radius-card) bg-white ring-1 ring-slate-200 md:block dark:bg-slate-900 dark:ring-slate-800">
            <table className="w-full min-w-[46rem] text-sm tabular-nums">
              <thead className="text-xs text-slate-600 dark:text-slate-400">
                <tr className="[&>th]:px-2 [&>th]:py-2.5 [&>th]:text-start [&>th]:align-bottom [&>th]:font-semibold">
                  <th scope="col">מזהה</th>
                  <th scope="col">צרכן</th>
                  <th scope="col">כמות</th>
                  <th scope="col">הספק נקוב ליחידה</th>
                  <th scope="col">נצילות</th>
                  <th scope="col"><Ltr>cos φ</Ltr></th>
                  <th scope="col">מקדם ביקוש</th>
                  <th scope="col" className="bg-brand-50 text-brand-800 dark:bg-brand-950/50 dark:text-brand-200">זרם נקוב ליחידה<br />מחושב</th>
                  <th scope="col" className="bg-brand-50 text-brand-800 dark:bg-brand-950/50 dark:text-brand-200"><Ltr>P</Ltr> ביקוש, <Ltr>kW</Ltr><br />מחושב</th>
                  <th scope="col" className="bg-brand-50 text-brand-800 dark:bg-brand-950/50 dark:text-brand-200"><Ltr>Q</Ltr> ביקוש, <Ltr>kvar</Ltr><br />מחושב</th>
                  <th scope="col"><span className="sr-only">עריכה</span></th>
                </tr>
              </thead>
              <tbody>
                {own.map(({ load, row }) => (
                  <tr key={load.id} className="border-t border-slate-200 dark:border-slate-800 [&>td]:px-2 [&>td]:py-2 [&>th]:px-2 [&>th]:py-2">
                    <td><Ltr className="font-mono">{load.id}</Ltr></td>
                    <th scope="row" className="text-start font-bold">
                      {load.name}
                      {load.note && <span className="block text-xs font-normal text-slate-600 dark:text-slate-400">{load.note}</span>}
                    </th>
                    <td>{load.quantity}</td>
                    <td><Ltr>{plain(load.ratedPowerKw)} kW</Ltr></td>
                    <td>{plain(load.efficiency)}</td>
                    <td>{plain(load.powerFactor)}</td>
                    <td>{plain(load.demandFactor)}</td>
                    <td className="bg-brand-50 dark:bg-brand-950/50"><Ltr>{row ? num(row.unitCurrent, 1) : "–"} A</Ltr></td>
                    <td className="bg-brand-50 dark:bg-brand-950/50">{row ? num(roundTo(row.demandKw, 1), 1) : "–"}</td>
                    <td className="bg-brand-50 dark:bg-brand-950/50">{row ? num(roundTo(row.demandKvar, 1), 1) : "–"}</td>
                    <td>
                      <button type="button" onClick={() => setDraft(toDraft(load))} aria-label={`עריכה: ${load.name}`} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950">
                        עריכה
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 font-bold dark:border-slate-300 [&>td]:px-2 [&>td]:py-2.5 [&>th]:px-2 [&>th]:py-2.5">
                  <td />
                  <th scope="row" className="text-start">סך הכול, הצרכנים של הלוח</th>
                  <td colSpan={6} />
                  <td className="bg-brand-50 dark:bg-brand-950/50">{num(ownSum.demandKw, 1)}</td>
                  <td className="bg-brand-50 dark:bg-brand-950/50">{num(ownSum.demandKvar, 1)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <button type="button" onClick={() => setDraft(newDraft(panelId, data.loads))} className={buttonClass("secondary", "min-h-12 w-full")}>
          + הוספת צרכן
        </button>
      </div>

      {hasRows && (
        <Card className="space-y-3">
          <h3 className="font-bold">כל המתקן</h3>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
            <Figure label="הספק מותקן" value={`${num(total.installedKw, 1)} kW`} />
            <Figure label={<>סכום <Ltr>P</Ltr> ביקוש</>} value={`${num(total.demandKw, 1)} kW`} />
            <Figure label={<>סכום <Ltr>Q</Ltr> ביקוש</>} value={`${num(total.demandKvar, 1)} kvar`} />
          </dl>
          <Simultaneity
            key={`${mode}-${data.simultaneity}-${data.simultaneityNote}`}
            value={data.simultaneity}
            note={data.simultaneityNote}
            disabled={pending}
            onCommit={(simultaneity, simultaneityNote) => commit({ ...data, simultaneity, simultaneityNote })}
          />
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
            <Figure label={<><Ltr>P</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKw, 1)} kW`} />
            <Figure label={<><Ltr>Q</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKvar, 1)} kvar`} />
            <Figure label={<>הספק מדומה <Ltr>S</Ltr></>} value={`${num(main.apparentKva, 1)} kVA`} />
            <Figure label="זרם בהזנה הראשית" value={`${num(main.current, 0)} A`} />
          </dl>
        </Card>
      )}

      {draft && (
        <RowEditor
          key={`${draft.originalId ?? "new"}-${draft.id}`}
          initial={draft}
          panels={data.panels}
          pending={pending}
          saveError={saveError}
          sandbox={mode === "example"}
          askFirst={mode === "mine" && draft.originalId === null && mine.data.loads.length === 0}
          onClose={() => {
            setSaveError("");
            setDraft(null);
          }}
          onSave={saveDraft}
          onDelete={deleteLoad}
          onDuplicate={duplicate}
        />
      )}

      {panelSheet && !isMain && (
        <PanelEditor
          panel={panel}
          panels={data.panels}
          rows={ownLoads.length}
          subPanels={subPanels.length}
          pending={pending}
          saveError={saveError}
          onClose={() => {
            setSaveError("");
            setPanelSheet(false);
          }}
          onSave={savePanel}
          onDelete={deletePanel}
        />
      )}
    </section>
  );
}

/** The simultaneity factor between the panels and the reason for it. Both are the learner's, and both go into the book. */
function Simultaneity({ value, note, disabled, onCommit }: { value: number; note: string; disabled: boolean; onCommit: (value: number, note: string) => void }) {
  const [text, setText] = useState(plain(value));
  const [reason, setReason] = useState(note);
  const parsed = toNumber(text);
  const valid = parsed > 0 && parsed <= 1;
  const [touched, setTouched] = useState(false);
  const push = () => {
    setTouched(true);
    if (valid && (parsed !== value || reason.trim() !== note)) onCommit(parsed, reason.trim());
  };
  return (
    <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
      <TextField
        label="מקדם בו־זמניות"
        value={text}
        onChange={setText}
        onBlur={push}
        disabled={disabled}
        error={touched && !valid ? "מספר בין 0 ל-1, למשל 0.85" : undefined}
        hint="בין הלוחות"
      />
      <TextField
        label="הנימוק למקדם הבו־זמניות"
        value={reason}
        onChange={setReason}
        onBlur={push}
        numeric={false}
        disabled={disabled}
        hint="אילו לוחות אינם מגיעים לשיא באותה שעה, ולמה. הנימוק נכנס לספר."
      />
    </div>
  );
}

function PanelEditor({
  panel,
  panels,
  rows,
  subPanels,
  pending,
  saveError,
  onClose,
  onSave,
  onDelete,
}: {
  panel: ProjectPanel;
  panels: readonly ProjectPanel[];
  rows: number;
  subPanels: number;
  pending: boolean;
  saveError: string;
  onClose: () => void;
  onSave: (panel: ProjectPanel) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState(panel.name);
  const [fedFrom, setFedFrom] = useState(panel.fedFrom ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sources = [{ value: "", label: "הלוח הראשי" }, ...panels.filter((p) => canFeedFrom(panels, panel.id, p.id)).map((p) => ({ value: p.id, label: p.name }))];
  const empty = rows === 0 && subPanels === 0;
  return (
    <Modal title="עריכת הלוח" onClose={onClose} size="lg">
      <form
        className="space-y-4 px-5 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave({ ...panel, name: name.trim(), fedFrom: fedFrom === "" ? null : fedFrom });
        }}
      >
        <TextField label="שם הלוח" value={name} onChange={setName} numeric={false} error={name.trim() ? undefined : "כתבו את שם הלוח"} />
        <SelectField label="מוזן מ" value={fedFrom} options={sources} onChange={setFedFrom} hint="לוח משנה מוזן מלוח אחר, והזרם שלו נכלל בהזנה של אותו לוח." />
        <SaveError text={saveError} />
        <button type="submit" disabled={pending || !name.trim()} className={buttonClass("primary", "min-h-12 w-full")}>
          {pending ? "שומר…" : "שמירה"}
        </button>
        {!empty ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            כדי למחוק את הלוח, העבירו קודם את השורות שלו ללוח אחר או מחקו אותן{subPanels > 0 ? ", ושנו את ההזנה של לוחות המשנה שלו" : ""}.
          </p>
        ) : confirmDelete ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-sm ring-1 ring-rose-200 dark:bg-rose-950/40 dark:ring-rose-900">
            <span className="font-semibold">למחוק את הלוח?</span>
            <button type="button" disabled={pending} onClick={() => onDelete(panel.id)} className="min-h-11 rounded-xl bg-rose-700 px-4 font-semibold text-white">
              כן, למחוק
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 text-sm font-semibold text-rose-800 dark:text-rose-200">
            מחיקת הלוח
          </button>
        )}
      </form>
    </Modal>
  );
}

function RowEditor({
  initial,
  panels,
  pending,
  saveError,
  sandbox,
  askFirst,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}: {
  initial: Draft;
  panels: readonly ProjectPanel[];
  pending: boolean;
  saveError: string;
  sandbox: boolean;
  /** The first row of the learner's own table: they calculate the unit current themselves before it is shown. */
  askFirst: boolean;
  onClose: () => void;
  onSave: (load: ProjectLoad, originalId: string | null, andNext: boolean) => void;
  onDelete: (id: string) => void;
  onDuplicate: (load: ProjectLoad, originalId: string | null) => void;
}) {
  const isNew = initial.originalId === null;
  const [d, setD] = useState<Draft>(initial);
  const [touched, setTouched] = useState<ReadonlySet<FieldKey>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [lastValid, setLastValid] = useState<ProjectLoad | null>(() => parseDraft(initial).load);
  const [guess, setGuess] = useState("");
  const [guessed, setGuessed] = useState(!askFirst);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(initial);

  const { load, errors } = parseDraft(d);
  const shown = load ?? lastValid;
  const row = shown ? safeRow(shown) : null;
  const err = (key: FieldKey) => (submitted || !isNew || touched.has(key) ? errors[key] : undefined);
  const blur = (key: FieldKey) => () => setTouched((t) => new Set(t).add(key));
  const missing = (Object.keys(errors) as FieldKey[]).map((k) => FIELD_LABELS[k]).filter(Boolean);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    const next = { ...d, [key]: value };
    if (key === "kind" && value === "electric") next.efficiency = "1";
    setD(next);
    const parsed = parseDraft(next).load;
    if (parsed) setLastValid(parsed);
  }

  function submit(andNext: boolean) {
    setSubmitted(true);
    if (load && guessed) return onSave(load, initial.originalId, andNext);
    // Take the learner to the first field that needs fixing.
    requestAnimationFrame(() => {
      const first = formRef.current?.querySelector<HTMLElement>("[aria-invalid]");
      first?.focus();
      first?.scrollIntoView({ block: "center" });
    });
  }

  const u = shown?.phases === 1 ? "0.23" : "0.4";
  const guessValue = toNumber(guess);
  const checkGuess = () => {
    if (load && Number.isFinite(guessValue)) setGuessed(true);
  };
  const guessOk = row ? Math.abs(guessValue - row.unitCurrent) <= Math.max(0.05, row.unitCurrent * 0.02) : false;
  const diagnosis = row && shown && !guessOk ? diagnoseCurrentGuess(guessValue, shown, row.unitCurrent) : null;

  return (
    <Modal
      title={isNew ? "צרכן חדש" : d.name || "צרכן"}
      onClose={() => (dirty && !confirmClose ? setConfirmClose(true) : onClose())}
      headerExtra={sandbox ? <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-900 dark:bg-brand-900 dark:text-brand-100">ארגז חול</span> : isNew ? undefined : <Ltr className="font-mono text-sm text-slate-600 dark:text-slate-400">{initial.id}</Ltr>}
      size="lg"
    >
      <form
        ref={formRef}
        className="max-h-[80dvh] scroll-pb-32 space-y-4 overflow-y-auto px-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <TextField label="שם הצרכן" value={d.name} onChange={(v) => set("name", v)} onBlur={blur("name")} error={err("name")} numeric={false} autoFocus={isNew} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="לוח" value={d.panel} options={panels.map((p) => ({ value: p.id, label: p.name }))} onChange={(v) => set("panel", v)} className="col-span-2" />
          <SelectField label="סוג הצרכן" value={d.kind} options={LOAD_KINDS.map((k) => ({ value: k, label: LOAD_KIND_LABELS[k] }))} onChange={(v) => set("kind", v)} className="col-span-2" />
          <TextField label="כמות" value={d.quantity} onChange={(v) => set("quantity", v)} onBlur={blur("quantity")} error={err("quantity")} />
          <TextField
            label={<>הספק נקוב, <Ltr>kW</Ltr></>}
            value={d.ratedPowerKw}
            onChange={(v) => set("ratedPowerKw", v)}
            onBlur={blur("ratedPowerKw")}
            error={err("ratedPowerKw")}
            hint={d.kind === "electric" ? "ליחידה אחת, הספק חשמלי" : "ליחידה אחת, על הציר"}
          />
          <TextField
            label="נצילות"
            value={d.efficiency}
            onChange={(v) => set("efficiency", v)}
            onBlur={blur("efficiency")}
            error={err("efficiency")}
            hint={d.kind === "electric" ? "1 לצרכן שאינו מנוע" : d.kind === "vfd" ? "המנוע כפול משנה התדר, מדפי הנתונים" : "0.945 או 94.5%, מלוחית המנוע"}
          />
          <TextField
            label={<Ltr>cos φ</Ltr>}
            value={d.powerFactor}
            onChange={(v) => set("powerFactor", v)}
            onBlur={blur("powerFactor")}
            error={err("powerFactor")}
            hint={d.kind === "vfd" ? "גורם ההיסט בכניסה למשנה התדר" : undefined}
          />
          <TextField label="מקדם ביקוש" value={d.demandFactor} onChange={(v) => set("demandFactor", v)} onBlur={blur("demandFactor")} error={err("demandFactor")} hint="בין 0 ל-1" />
          <SelectField label="מופעים" value={d.phases} options={[{ value: 3, label: "תלת־מופעי" }, { value: 1, label: "חד־מופעי" }]} onChange={(v) => set("phases", v)} />
        </div>
        <TextField
          label="הנימוק למקדם הביקוש"
          value={d.note}
          onChange={(v) => set("note", v)}
          onBlur={blur("note")}
          numeric={false}
          error={err("note")}
          hint="משפט אחד על אופן העבודה של הצרכן בשיא שלו. הוא נכנס לספר ליד השורה."
        />

        {!guessed ? (
          <div className="space-y-2 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
            <p className="text-sm font-semibold">בשורה הראשונה מחשבים לבד: מה הזרם הנקוב של יחידה אחת?</p>
            <div className="flex items-end gap-2">
              <TextField label={<>הזרם שחישבתם, <Ltr>A</Ltr></>} value={guess} onChange={setGuess} onEnter={checkGuess} className="flex-1" />
              <button type="button" disabled={!load || !Number.isFinite(guessValue)} onClick={checkGuess} className={buttonClass("secondary", "min-h-11")}>
                בדיקה
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {!load ? `קודם משלימים את הנתונים שלמעלה${missing.length > 0 ? `. חסר או שגוי: ${missing.join(", ")}` : ""}.` : "השמירה נפתחת אחרי הבדיקה. אין על זה ציון."}
            </p>
          </div>
        ) : (
          row &&
          shown && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              {askFirst && (
                <p className={cn("text-sm font-bold", guessOk ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200")}>
                  {guessOk ? "נכון. זה גם מה שהחישוב כאן נותן." : `לא בדיוק. ${diagnosis ?? "השוו את החישוב שלכם להצבה שלמטה."}`}
                </p>
              )}
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{load ? "מחושב" : "מחושב לפי הערכים הקודמים. תקנו את השדה המסומן כדי לעדכן."}</p>
              <Computed label="זרם נקוב ליחידה" value={`${num(row.unitCurrent, 1)} A`}>
                {shown.phases === 3 ? "P / (√3 · U · η · cos φ)" : "P / (U · η · cos φ)"}
                <br />
                {plain(shown.ratedPowerKw)} / ({shown.phases === 3 ? "1.732 · " : ""}
                {u} · {plain(shown.efficiency)} · {plain(shown.powerFactor)})
              </Computed>
              {shown.kind === "vfd" && <p className="text-xs">זה זרם היסוד בלבד. זרם הכניסה של משנה התדר גבוה ממנו; קחו אותו מדף הנתונים.</p>}
              <Computed label={<><Ltr>P</Ltr> ביקוש</>} value={`${num(roundTo(row.demandKw, 1), 1)} kW`}>
                n · P / η · k = {shown.quantity} · {plain(shown.ratedPowerKw)} / {plain(shown.efficiency)} · {plain(shown.demandFactor)}
              </Computed>
              <Computed label={<><Ltr>Q</Ltr> ביקוש</>} value={`${num(roundTo(row.demandKvar, 1), 1)} kvar`}>
                P · tan φ = {shown.quantity} · {plain(shown.ratedPowerKw)} / {plain(shown.efficiency)} · {plain(shown.demandFactor)} · {num(Math.sqrt(1 - shown.powerFactor ** 2) / shown.powerFactor, 4)}
              </Computed>
            </div>
          )
        )}

        {!isNew &&
          (confirmDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-sm ring-1 ring-rose-200 dark:bg-rose-950/40 dark:ring-rose-900">
              <span className="font-semibold">למחוק את השורה? אי אפשר לבטל.</span>
              <button type="button" disabled={pending} onClick={() => onDelete(initial.id)} className="min-h-11 rounded-xl bg-rose-700 px-4 font-semibold text-white">
                כן, למחוק
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" disabled={pending || !load} onClick={() => load && onDuplicate(load, initial.originalId)} className={buttonClass("secondary", "min-h-11")}>
                שכפול השורה
              </button>
              <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-rose-800 ring-1 ring-rose-300 dark:text-rose-200 dark:ring-rose-800">
                מחיקת השורה
              </button>
            </div>
          ))}

        <div className="sticky bottom-0 -mx-5 space-y-2 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900">
          <SaveError text={saveError} />
          {confirmClose ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold">יש שינויים שלא נשמרו.</span>
              <span className="flex gap-2">
                <button type="button" onClick={onClose} className={buttonClass("secondary", "min-h-11")}>
                  לסגור בלי לשמור
                </button>
                <button type="button" onClick={() => setConfirmClose(false)} className={buttonClass("primary", "min-h-11")}>
                  להמשיך
                </button>
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="submit" disabled={pending || !guessed} className={buttonClass("primary", "min-h-12")}>
                {pending ? "שומר…" : sandbox ? "עדכון" : "שמירה"}
              </button>
              <button type="button" disabled={pending || !guessed} onClick={() => submit(true)} className={buttonClass("secondary", "min-h-12")}>
                {sandbox ? "עדכון, ולצרכן הבא" : "שמירה, ולצרכן הבא"}
              </button>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

function Computed({ label, value, children }: { label: React.ReactNode; value: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <Ltr className="font-mono font-bold">{value}</Ltr>
      </p>
      <p dir="ltr" className="text-start font-mono text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {children}
      </p>
    </div>
  );
}

function SaveError({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold ring-1 ring-rose-300 dark:bg-rose-950/40 dark:ring-rose-800">
      {text}
    </p>
  );
}
