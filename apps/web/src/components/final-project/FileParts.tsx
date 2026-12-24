"use client";

import { summarizeLoads } from "@electricademy/calc";
import { evaluateSaved, panelDemand } from "@/lib/circuitCard";
import { mainCurrent, rowResults } from "@/lib/finalProjectUnits";
import { isCircuitStale, MAIN_BOARD_ID, panelLoads, type ProjectFileData, type ProjectPanel } from "@/lib/projectFile";
import { Ltr } from "./fields";
import { num, plain } from "./format";
import { useProject } from "./ProjectContext";

/** The parts of the learner's file that matter in one unit, to read beside the lesson. Nothing is edited here. */
export function FileParts({ unit, tableOnPage, onGo }: { unit: string; tableOnPage: boolean; onGo: () => void }) {
  const { live } = useProject();
  if (live.loads.length === 0 && (unit !== "circuit-card" || Object.keys(live.circuits).length === 0)) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">טבלת העומסים עוד ריקה. ברגע שתמלאו שורה, היא תופיע כאן.</p>;
  }
  if (unit === "single-line") return <PanelTree data={live} />;
  if (unit === "circuit-card") return <Cards data={live} />;
  return <Panels data={live} tableOnPage={tableOnPage} onGo={onGo} />;
}

/** Shows a panel's rows in the table on this page. */
function goTo(id: string) {
  const group = [...document.querySelectorAll<HTMLElement>(`[data-panel-group="${CSS.escape(id)}"]`)].find((el) => el.getClientRects().length > 0);
  group?.scrollIntoView({ block: "center" });
  (group?.querySelector<HTMLElement>("[data-panel-name]") ?? group?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
}

function Panels({ data, tableOnPage, onGo }: { data: ProjectFileData; tableOnPage: boolean; onGo: () => void }) {
  const all = rowResults(data.loads);
  const main = summarizeLoads(all, { simultaneity: data.simultaneity });
  return (
    <div className="space-y-3">
      <table className="w-full text-sm">
        <thead className="text-xs text-slate-600 dark:text-slate-400">
          <tr className="[&>th]:pb-1 [&>th]:font-semibold">
            <th scope="col" className="text-start">לוח</th>
            <th scope="col" className="text-end"><Ltr>P</Ltr>, <Ltr>kW</Ltr></th>
            <th scope="col" className="text-end">בהזנה, <Ltr>A</Ltr></th>
          </tr>
        </thead>
        <tbody>
          {data.panels.map((p) => {
            const rows = rowResults(panelLoads(data, p.id, p.id !== MAIN_BOARD_ID));
            if (rows.length === 0 && p.id === MAIN_BOARD_ID) return null;
            const s = summarizeLoads(rows);
            const name = p.id === MAIN_BOARD_ID ? "ישירות מהראשי" : p.name;
            return (
              <tr key={p.id} className="border-t border-slate-200 dark:border-slate-700 [&>*]:py-1">
                <th scope="row" className="text-start font-semibold">
                  {tableOnPage ? (
                    <button
                      type="button"
                      onClick={() => {
                        onGo();
                        // After a sheet has closed and given the focus back.
                        setTimeout(() => goTo(p.id), 80);
                      }}
                      className="min-h-8 text-start text-brand-700 underline dark:text-brand-300"
                    >
                      {name}
                    </button>
                  ) : (
                    name
                  )}
                </th>
                <td className="text-end font-mono">{rows.length > 0 ? num(s.demandKw, 1) : "–"}</td>
                <td className="text-end font-mono font-bold">{rows.length > 0 ? num(s.current, 0) : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <dl className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60 [&>div]:flex [&>div]:justify-between">
        <div>
          <dt>מקדם בו־זמניות</dt>
          <dd>
            <Ltr className="font-mono">{plain(data.simultaneity)}</Ltr>
          </dd>
        </div>
        <div>
          <dt>כל המתקן</dt>
          <dd>
            <Ltr className="font-mono">{num(main.demandKw, 1)} kW</Ltr>
          </dd>
        </div>
        <div className="font-bold">
          <dt>בהזנה הראשית</dt>
          <dd>
            <Ltr className="font-mono">{num(main.current, 0)} A</Ltr>
          </dd>
        </div>
      </dl>
    </div>
  );
}

/** Who feeds whom, with the current of each feeder. */
function PanelTree({ data }: { data: ProjectFileData }) {
  const current = mainCurrent(data);
  const branch = (parent: string | null) => {
    const children = data.panels.filter((p) => p.id !== MAIN_BOARD_ID && p.fedFrom === parent);
    if (children.length === 0) return null;
    return (
      <ul className="ms-2 border-s-2 border-slate-300 ps-3 dark:border-slate-600">
        {children.map((p: ProjectPanel) => {
          const d = panelDemand(data, p.id);
          return (
            <li key={p.id}>
              <Line name={p.name} current={d?.current ?? null} />
              {branch(p.id)}
            </li>
          );
        })}
      </ul>
    );
  };
  return (
    <div className="space-y-2 text-sm">
      <Line name="הלוח הראשי" current={current} />
      {branch(null)}
      <p className="text-xs text-slate-600 dark:text-slate-400">אורך ותוואי של כל הזנה עוד לא נשמרים בתיק. רשמו אותם בינתיים בספר.</p>
    </div>
  );
}

function Line({ name, current }: { name: string; current: number | null }) {
  return (
    <span className="flex justify-between gap-2 py-1">
      <span className="font-semibold">{name}</span>
      <Ltr className="font-mono">{current === null ? "–" : `${num(current, 0)} A`}</Ltr>
    </span>
  );
}

function Cards({ data }: { data: ProjectFileData }) {
  const cards = Object.values(data.circuits);
  return (
    <div className="space-y-4 text-sm">
      {data.loads.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">זרם בהזנה לכל לוח</p>
          {data.panels
            .filter((p) => p.id !== MAIN_BOARD_ID)
            .map((p) => (
              <Line key={p.id} name={p.name} current={panelDemand(data, p.id)?.current ?? null} />
            ))}
        </div>
      )}
      <div>
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">כרטיסים שמורים</p>
        {cards.length === 0 && <p className="py-1">עוד אין.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {cards.map((c) => {
            const e = evaluateSaved(data, c);
            return (
              <li key={c.id} className="py-1.5">
                <span className="flex justify-between gap-2">
                  <span className="font-semibold">{c.name}</span>
                  <Ltr className="font-mono">{plain(c.section)} mm²</Ltr>
                </span>
                {e && (
                  <span className={e.withinLimit ? "" : "font-bold text-rose-800 dark:text-rose-200"}>
                    מפל בקטע <Ltr>{num(e.drop.percent, 2)}%</Ltr>, עד סופו <Ltr>{num(e.pathPercent, 2)}%</Ltr> {e.withinLimit ? "מתוך" : "מעל"} <Ltr>3%</Ltr>
                  </span>
                )}
                {isCircuitStale(data, c) && <span className="ms-1 inline-flex rounded-full bg-amber-300 px-2 text-xs font-bold text-slate-950">לבדוק מחדש</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
