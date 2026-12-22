"use client";

import { useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { loadRow, roundTo, summarizeLoads, type LoadRowResult } from "@electricademy/calc";
import { buttonClass, Card, cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { saveLoadTable } from "@/lib/projectFileActions";
import {
  exampleProjectFile,
  LOAD_KIND_LABELS,
  LOAD_KINDS,
  loadSchema,
  nextLoadId,
  nextPanelId,
  START_METHODS,
  type ProjectFileData,
  type ProjectFileState,
  type ProjectLoad,
} from "@/lib/projectFile";
import { Figure, Ltr, TextField, toNumber } from "./fields";
import { num, plain } from "./format";

/**
 * The load table of the learner's project (unit 1 of the final-project course).
 * Phones get a list of rows and a bottom sheet to edit one row; wider screens get the full table.
 * "My project" is saved to the account; the example facility is a sandbox that is never saved or exported.
 */

type Mode = "mine" | "example";
type NumericField = "quantity" | "ratedPowerKw" | "efficiency" | "powerFactor" | "demandFactor";

interface Draft extends Omit<ProjectLoad, NumericField> {
  quantity: string;
  ratedPowerKw: string;
  efficiency: string;
  powerFactor: string;
  demandFactor: string;
  isNew: boolean;
}

function toDraft(load: ProjectLoad): Draft {
  return {
    ...load,
    quantity: String(load.quantity),
    ratedPowerKw: plain(load.ratedPowerKw),
    efficiency: plain(load.efficiency),
    powerFactor: plain(load.powerFactor),
    demandFactor: plain(load.demandFactor),
    isNew: false,
  };
}

function newDraft(panel: string, loads: readonly ProjectLoad[]): Draft {
  return {
    id: nextLoadId(panel, loads),
    panel,
    name: "",
    kind: "motor",
    quantity: "1",
    ratedPowerKw: "",
    efficiency: "",
    powerFactor: "",
    demandFactor: "1",
    phases: 3,
    start: "ישירה",
    note: "",
    isNew: true,
  };
}

function parseDraft(d: Draft): { load: ProjectLoad | null; errors: Partial<Record<keyof ProjectLoad, string>> } {
  const parsed = loadSchema.safeParse({
    id: d.id,
    panel: d.panel,
    name: d.name,
    kind: d.kind,
    quantity: toNumber(d.quantity),
    ratedPowerKw: toNumber(d.ratedPowerKw),
    efficiency: toNumber(d.efficiency),
    powerFactor: toNumber(d.powerFactor),
    demandFactor: toNumber(d.demandFactor),
    phases: d.phases,
    start: d.kind === "electric" ? null : d.start,
    note: d.note,
  });
  if (parsed.success) return { load: parsed.data, errors: {} };
  const errors: Partial<Record<keyof ProjectLoad, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof ProjectLoad | undefined;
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

export function LoadTable({ initial, signedIn, loginHref }: { initial: ProjectFileState; signedIn: boolean; loginHref: string }) {
  const [mode, setMode] = useState<Mode>("mine");
  const [mine, setMine] = useState<ProjectFileState>(initial);
  const [example, setExample] = useState<ProjectFileData>(() => exampleProjectFile());
  const data = mode === "mine" ? mine.data : example;
  const [panelByMode, setPanelByMode] = useState<Record<Mode, string>>({ mine: initial.data.panels[0]!.id, example: "1" });
  const panelId = data.panels.some((p) => p.id === panelByMode[mode]) ? panelByMode[mode] : data.panels[0]!.id;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState("");
  const [addingPanel, setAddingPanel] = useState(false);
  const [newPanelName, setNewPanelName] = useState("");
  const [pending, startTransition] = useTransition();

  const computed = useMemo(() => data.loads.map((load) => ({ load, row: safeRow(load) })), [data.loads]);
  const inPanel = computed.filter((c) => c.load.panel === panelId);
  const valid = (list: typeof computed) => list.flatMap((c) => (c.row ? [c.row] : []));
  const panelSum = summarizeLoads(valid(inPanel));
  const total = summarizeLoads(valid(computed));
  const main = summarizeLoads(valid(computed), { simultaneity: data.simultaneity });
  const panel = data.panels.find((p) => p.id === panelId)!;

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
    startTransition(async () => {
      const result = await saveLoadTable({
        baseRevision: previous.revision,
        panels: next.panels,
        loads: next.loads,
        simultaneity: next.simultaneity,
      });
      if (result.ok) {
        setMine(result.state);
        setStatus("נשמר בתיק הפרויקט.");
        done?.();
      } else {
        setMine(result.state ?? previous);
        setStatus(result.message);
      }
    });
  }

  function saveDraft(load: ProjectLoad, isNew: boolean, andNext: boolean) {
    const loads = isNew ? [...data.loads, load] : data.loads.map((l) => (l.id === load.id ? load : l));
    commit({ ...data, loads }, () => {
      if (!andNext) return setDraft(null);
      const rows = loads.filter((l) => l.panel === load.panel);
      const following = rows[rows.findIndex((l) => l.id === load.id) + 1];
      setDraft(following ? toDraft(following) : newDraft(load.panel, loads));
    });
  }

  function deleteLoad(id: string) {
    commit({ ...data, loads: data.loads.filter((l) => l.id !== id) }, () => setDraft(null));
  }

  function addPanel() {
    const name = newPanelName.trim();
    if (!name) return;
    const id = nextPanelId(data.panels);
    commit({ ...data, panels: [...data.panels, { id, name }] }, () => {
      setPanelByMode((p) => ({ ...p, [mode]: id }));
      setAddingPanel(false);
      setNewPanelName("");
    });
  }

  async function copyTable() {
    const header = ["מזהה", "צרכן", "כמות", "הספק נקוב ליחידה (kW)", "נצילות", "cos φ", "מקדם ביקוש", "זרם נקוב ליחידה (A)", "P ביקוש (kW)", "Q ביקוש (kvar)", "נימוק למקדם הביקוש"];
    const rows = inPanel.map(({ load, row }) => [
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
    rows.push(["", "סך הכול ללוח", "", "", "", "", "", "", num(panelSum.demandKw, 1), num(panelSum.demandKvar, 1), ""]);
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
      setStatus("ההעתקה לא הצליחה בדפדפן הזה. אפשר לסמן את הטבלה ולהעתיק ידנית.");
    }
  }

  return (
    <section className="lesson-widget my-8 space-y-4" aria-label="טבלת העומסים">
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
          ארגז חול: אפשר לשנות כאן כל מספר ולראות מה קורה. השינויים לא נשמרים ולא נכנסים לספר שלך.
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
          <label className="min-w-0 flex-1 text-sm">
            <span className="mb-1 block font-medium">שם הלוח החדש</span>
            <input
              autoFocus
              value={newPanelName}
              onChange={(e) => setNewPanelName(e.target.value)}
              placeholder="למשל: ל-1 קירור"
              maxLength={60}
              className="min-h-11 w-full rounded-xl bg-white px-3 text-base ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark"
            />
          </label>
          <button type="submit" disabled={pending || !newPanelName.trim()} className={buttonClass("primary", "min-h-11")}>
            הוספה
          </button>
          <button type="button" onClick={() => setAddingPanel(false)} className={buttonClass("ghost", "min-h-11")}>
            ביטול
          </button>
        </form>
      )}

      <Card className="space-y-3">
        <h3 className="font-bold">סיכום הלוח: {panel.name}</h3>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure label={<><Ltr>P</Ltr> ביקוש</>} value={`${num(panelSum.demandKw, 1)} kW`} />
          <Figure label={<><Ltr>Q</Ltr> ביקוש</>} value={`${num(panelSum.demandKvar, 1)} kvar`} />
          <Figure label={<>הספק מדומה <Ltr>S</Ltr></>} value={`${num(panelSum.apparentKva, 1)} kVA`} />
          <Figure label={<Ltr>cos φ</Ltr>} value={num(panelSum.powerFactor, 2)} />
        </dl>
        <p className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white dark:bg-slate-800">
          <span className="text-sm font-semibold">זרם בהזנה ללוח</span>
          <Ltr className="font-mono text-lg font-bold">{num(panelSum.current, 0)} A</Ltr>
        </p>
      </Card>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-600 dark:text-slate-400">
            {inPanel.length === 0 ? "עוד אין צרכנים בלוח הזה" : `${inPanel.length} צרכנים בלוח`}
          </h3>
          {mode === "mine" && inPanel.length > 0 && (
            <button type="button" onClick={copyTable} className="min-h-11 text-sm font-semibold text-brand-700 dark:text-brand-300">
              העתקת הטבלה לספר
            </button>
          )}
        </div>

        {inPanel.length === 0 && (
          <p className="rounded-xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-800">
            התחילו מהצרכן הגדול ביותר בלוח. כל צרכן, או קבוצה של צרכנים זהים, הוא שורה אחת.
          </p>
        )}

        {/* Phones: one row per consumer; tapping opens the sheet. */}
        <ul className="space-y-2 md:hidden">
          {inPanel.map(({ load, row }) => (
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
                <span className="flex shrink-0 flex-col items-end">
                  <Ltr className="font-mono font-bold">{row ? num(roundTo(row.demandKw, 1), 1) : "–"} kW</Ltr>
                  <Ltr className="font-mono text-xs text-slate-600 dark:text-slate-400">{row ? num(row.unitCurrent, 1) : "–"} A</Ltr>
                </span>
                <span aria-hidden className="text-slate-500">
                  ‹
                </span>
              </button>
            </li>
          ))}
        </ul>

        {/* Wider screens: the whole table; a row's button opens the same editor. */}
        {inPanel.length > 0 && (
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
                {inPanel.map(({ load, row }) => (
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
                      <button type="button" onClick={() => setDraft(toDraft(load))} aria-label={`עריכה: ${load.name}`} className="min-h-9 rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950">
                        עריכה
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 font-bold dark:border-slate-300 [&>td]:px-2 [&>td]:py-2.5 [&>th]:px-2 [&>th]:py-2.5">
                  <td />
                  <th scope="row" className="text-start">סך הכול ללוח</th>
                  <td colSpan={6} />
                  <td className="bg-brand-50 dark:bg-brand-950/50">{num(panelSum.demandKw, 1)}</td>
                  <td className="bg-brand-50 dark:bg-brand-950/50">{num(panelSum.demandKvar, 1)}</td>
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

      <Card className="space-y-3">
        <h3 className="font-bold">כל המתקן</h3>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Figure label="הספק מותקן" value={`${num(total.installedKw, 1)} kW`} />
          <Figure label={<>סכום <Ltr>P</Ltr> ביקוש</>} value={`${num(total.demandKw, 1)} kW`} />
          <Figure label={<>סכום <Ltr>Q</Ltr> ביקוש</>} value={`${num(total.demandKvar, 1)} kvar`} />
        </dl>
        <label className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span>
            מקדם בו־זמניות בין הלוחות
            <span className="block font-normal text-slate-600 dark:text-slate-400">הערכה שלכם, ויש לנמק אותה בספר</span>
          </span>
          <input
            type="text"
            inputMode="decimal"
            dir="ltr"
            disabled={pending}
            defaultValue={plain(data.simultaneity)}
            key={`${mode}-${data.simultaneity}`}
            onBlur={(e) => {
              const v = toNumber(e.target.value);
              if (v > 0 && v <= 1 && v !== data.simultaneity) commit({ ...data, simultaneity: v });
              else e.target.value = plain(data.simultaneity);
            }}
            className="min-h-11 w-20 rounded-xl bg-white text-center font-mono text-base font-bold ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark"
          />
        </label>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure label={<><Ltr>P</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKw, 1)} kW`} />
          <Figure label={<><Ltr>Q</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKvar, 1)} kvar`} />
          <Figure label={<>הספק מדומה <Ltr>S</Ltr></>} value={`${num(main.apparentKva, 1)} kVA`} />
          <Figure label="זרם כולל" value={`${num(main.current, 0)} A`} />
        </dl>
      </Card>

      <p role="status" aria-atomic="true" className="min-h-5 text-sm font-semibold text-slate-700 dark:text-slate-300">
        {pending ? "שומר…" : status}
      </p>

      {draft && (
        <RowEditor
          key={draft.id + (draft.isNew ? "-new" : "")}
          initial={draft}
          pending={pending}
          askFirst={mode === "mine" && draft.isNew && mine.data.loads.length === 0}
          onClose={() => setDraft(null)}
          onSave={saveDraft}
          onDelete={deleteLoad}
          onDuplicate={(load) => {
            // Keep what was typed in the row being copied, then open the copy.
            const loads = data.loads.map((l) => (l.id === load.id ? load : l));
            commit({ ...data, loads }, () => setDraft({ ...toDraft(load), id: nextLoadId(load.panel, loads), name: "", isNew: true }));
          }}
        />
      )}
    </section>
  );
}

function RowEditor({
  initial,
  pending,
  askFirst,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}: {
  initial: Draft;
  pending: boolean;
  /** The first row of the learner's own table: they calculate the unit current themselves before it is shown. */
  askFirst: boolean;
  onClose: () => void;
  onSave: (load: ProjectLoad, isNew: boolean, andNext: boolean) => void;
  onDelete: (id: string) => void;
  onDuplicate: (load: ProjectLoad) => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [touched, setTouched] = useState(false);
  const [lastValid, setLastValid] = useState<ProjectLoad | null>(() => parseDraft(initial).load);
  const [guess, setGuess] = useState("");
  const [guessed, setGuessed] = useState(!askFirst);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const kindId = useId();
  const phasesId = useId();
  const startId = useId();

  const { load, errors } = parseDraft(d);
  const shown = load ?? lastValid;
  const row = shown ? safeRow(shown) : null;
  const showError = (key: keyof ProjectLoad) => (touched || !d.isNew ? errors[key] : undefined);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    const next = { ...d, [key]: value };
    if (key === "kind" && value === "electric") {
      next.efficiency = "1";
      next.start = null;
    }
    if (key === "kind" && value !== "electric" && next.start === null) next.start = value === "vfd" ? "משנה תדר" : "ישירה";
    setD(next);
    const parsed = parseDraft(next).load;
    if (parsed) setLastValid(parsed);
  }

  function submit(andNext: boolean) {
    setTouched(true);
    if (load) onSave(load, d.isNew, andNext);
  }

  const u = shown?.phases === 1 ? "0.23" : "0.4";
  const guessValue = toNumber(guess);
  const guessOk = row ? Math.abs(guessValue - row.unitCurrent) <= Math.max(0.05, row.unitCurrent * 0.02) : false;

  return (
    <Modal title={d.isNew ? "צרכן חדש" : d.name || "צרכן"} onClose={onClose} headerExtra={<Ltr className="font-mono text-sm text-slate-600 dark:text-slate-400">{d.id}</Ltr>} className="sm:max-w-lg">
      <form
        className="max-h-[80dvh] space-y-4 overflow-y-auto px-5 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <TextField label="שם הצרכן" value={d.name} onChange={(v) => set("name", v)} error={showError("name")} numeric={false} autoFocus={d.isNew} />
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label htmlFor={kindId} className="mb-1 block text-sm font-semibold">
              סוג הצרכן
            </label>
            <select id={kindId} value={d.kind} onChange={(e) => set("kind", e.target.value as Draft["kind"])} className="min-h-11 w-full rounded-xl bg-white px-3 text-base ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark">
              {LOAD_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LOAD_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <TextField label="כמות" value={d.quantity} onChange={(v) => set("quantity", v)} error={showError("quantity")} />
          <TextField
            label={<>הספק נקוב, <Ltr>kW</Ltr></>}
            value={d.ratedPowerKw}
            onChange={(v) => set("ratedPowerKw", v)}
            error={showError("ratedPowerKw")}
            hint={d.kind === "electric" ? "ליחידה אחת, הספק חשמלי" : "ליחידה אחת, על הציר"}
          />
          <TextField label="נצילות" value={d.efficiency} onChange={(v) => set("efficiency", v)} error={showError("efficiency")} hint={d.kind === "electric" ? "1 לצרכן שאינו מנוע" : "בין 0 ל-1, מלוחית המנוע"} />
          <TextField label={<Ltr>cos φ</Ltr>} value={d.powerFactor} onChange={(v) => set("powerFactor", v)} error={showError("powerFactor")} hint={d.kind === "vfd" ? "גורם ההיסט בכניסה למשנה התדר" : undefined} />
          <TextField label="מקדם ביקוש" value={d.demandFactor} onChange={(v) => set("demandFactor", v)} error={showError("demandFactor")} hint="בין 0 ל-1, ויש לנמק אותו" />
          <div>
            <label htmlFor={phasesId} className="mb-1 block text-sm font-semibold">
              מופעים
            </label>
            <select id={phasesId} value={d.phases} onChange={(e) => set("phases", Number(e.target.value) === 1 ? 1 : 3)} className="min-h-11 w-full rounded-xl bg-white px-3 text-base ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark">
              <option value={3}>תלת־מופעי, 400 וולט</option>
              <option value={1}>חד־מופעי, 230 וולט</option>
            </select>
          </div>
          {d.kind !== "electric" && (
            <div className="col-span-2">
              <label htmlFor={startId} className="mb-1 block text-sm font-semibold">
                התנעה
              </label>
              <select id={startId} value={d.start ?? "ישירה"} onChange={(e) => set("start", e.target.value)} className="min-h-11 w-full rounded-xl bg-white px-3 text-base ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark">
                {START_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <TextField
          label="הנימוק למקדם הביקוש"
          value={d.note}
          onChange={(v) => set("note", v)}
          numeric={false}
          error={showError("note")}
          hint="משפט אחד על אופן העבודה של הצרכן. הוא נכנס לספר ליד השורה."
        />

        {!guessed ? (
          <div className="space-y-2 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
            <p className="text-sm font-semibold">בשורה הראשונה מחשבים לבד: מה הזרם הנקוב של יחידה אחת?</p>
            <div className="flex items-end gap-2">
              <TextField label={<>הזרם שחישבתם, <Ltr>A</Ltr></>} value={guess} onChange={setGuess} className="flex-1" />
              <button type="button" disabled={!row || !Number.isFinite(guessValue)} onClick={() => setGuessed(true)} className={buttonClass("secondary", "min-h-11")}>
                בדיקה
              </button>
            </div>
            {!row && <p className="text-xs text-slate-600 dark:text-slate-400">קודם ממלאים את הנתונים שלמעלה.</p>}
          </div>
        ) : (
          row &&
          shown && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              {askFirst && (
                <p className={cn("text-sm font-bold", guessOk ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200")}>
                  {guessOk ? "נכון. " : "לא בדיוק. "}
                  {guessOk ? "זה גם מה שהחישוב כאן נותן." : "השוו את החישוב שלכם להצבה שלמטה."}
                </p>
              )}
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                מחושב{load ? "" : ", לפי הערכים התקינים האחרונים"}
              </p>
              <Computed label="זרם נקוב ליחידה" value={`${num(row.unitCurrent, 1)} A`}>
                {shown.phases === 3 ? "P / (√3 · U · η · cos φ)" : "P / (U · η · cos φ)"}
                <br />
                {plain(shown.ratedPowerKw)} / ({shown.phases === 3 ? "1.732 · " : ""}
                {u} · {plain(shown.efficiency)} · {plain(shown.powerFactor)})
              </Computed>
              <Computed label={<><Ltr>P</Ltr> ביקוש</>} value={`${num(roundTo(row.demandKw, 1), 1)} kW`}>
                n · P / η · k = {shown.quantity} · {plain(shown.ratedPowerKw)} / {plain(shown.efficiency)} · {plain(shown.demandFactor)}
              </Computed>
              <Computed label={<><Ltr>Q</Ltr> ביקוש</>} value={`${num(roundTo(row.demandKvar, 1), 1)} kvar`}>
                P · tan φ = {shown.quantity} · {plain(shown.ratedPowerKw)} / {plain(shown.efficiency)} · {plain(shown.demandFactor)} · {num(Math.sqrt(1 - shown.powerFactor ** 2) / shown.powerFactor, 4)}
              </Computed>
            </div>
          )
        )}

        <div className="grid grid-cols-2 gap-2">
          <button type="submit" disabled={pending} className={buttonClass("primary", "min-h-12")}>
            {pending ? "שומר…" : "שמירה"}
          </button>
          <button type="button" disabled={pending} onClick={() => submit(true)} className={buttonClass("secondary", "min-h-12")}>
            שמירה, ולצרכן הבא
          </button>
        </div>
        {!d.isNew && (
          <button type="button" disabled={pending || !load} onClick={() => load && onDuplicate(load)} className="min-h-11 text-sm font-semibold text-brand-700 dark:text-brand-300">
            שכפול השורה, לצרכן דומה
          </button>
        )}
        {!d.isNew &&
          (confirmDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-sm ring-1 ring-rose-200 dark:bg-rose-950/40 dark:ring-rose-900">
              <span className="font-semibold">למחוק את השורה? אי אפשר לבטל.</span>
              <button type="button" disabled={pending} onClick={() => onDelete(d.id)} className="min-h-11 rounded-xl bg-rose-700 px-4 font-semibold text-white">
                כן, למחוק
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 text-sm font-semibold text-rose-800 dark:text-rose-200">
              מחיקת השורה
            </button>
          ))}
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
