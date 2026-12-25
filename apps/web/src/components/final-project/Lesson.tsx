import type { ReactNode } from "react";
import { FOOD_PLANT_PANELS, foodPlantLoads, loadRow, resistivityAt, roundTo, summarizeLoads } from "@electricademy/calc";
import { LOAD_KIND_LABELS } from "@/lib/projectFile";
import { Ltr } from "./fields";
import { Mixed } from "./Mixed";
import { num, plain } from "./format";

/** A worked example: numbered steps, each with a short title. */
export function WorkedExample({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="my-8 rounded-2xl border-s-4 border-brand-600 bg-white p-4 ring-1 ring-slate-200 sm:p-5 dark:border-brand-400 dark:bg-slate-900 dark:ring-slate-800">
      <p className="mb-1 text-xs font-semibold text-brand-700 dark:text-brand-300">דוגמה פתורה</p>
      <h3 className="!mt-0 !mb-4 !text-xl !font-bold">
        <Mixed text={title} />
      </h3>
      <ol className="!my-0 !list-none space-y-4 !ps-0">{children}</ol>
    </section>
  );
}

export function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="!my-0 flex gap-3">
      <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white dark:bg-slate-100 dark:text-slate-900">
        {n}
      </span>
      <div className="min-w-0 flex-1 [&>p]:!my-1.5">
        <p className="font-bold">
          <span className="sr-only">שלב {n}: </span>
          <Mixed text={title} />
        </p>
        {children}
      </div>
    </li>
  );
}

/** A number with its unit, or a symbol, inside Hebrew text: kept left to right and unbroken. */
export function N({ children }: { children: ReactNode }) {
  return (
    <bdi dir="ltr" className="font-mono text-[0.95em] whitespace-nowrap tabular-nums">
      {children}
    </bdi>
  );
}

/** A formula or a substitution line: left to right, monospace, wraps on a phone. */
export function Calc({ children }: { children: ReactNode }) {
  // The result, after the last "=", stands out and stays in one piece.
  const at = typeof children === "string" ? children.lastIndexOf(" = ") : -1;
  const result = at > 0 ? (children as string).slice(at + 3) : "";
  return (
    <p dir="ltr" className="!my-2 rounded-lg bg-slate-100 px-3 py-2 text-start font-mono text-sm leading-relaxed dark:bg-slate-800">
      {result && result.length <= 24 ? <>{(children as string).slice(0, at)} = <strong className="whitespace-nowrap">{result}</strong></> : children}
    </p>
  );
}

/** What the unit adds to the learner's project book. */
export function Deliverable({ children }: { children: ReactNode }) {
  return (
    <aside aria-label="התוצר של היחידה" className="my-6 rounded-xl bg-slate-900 p-4 text-white dark:bg-slate-800 [&>p]:!my-0">
      <p className="!mb-1 text-xs font-bold text-spark-300">התוצר של היחידה</p>
      {children}
    </aside>
  );
}

/**
 * The load table of one panel of the example facility, computed by the same engine the learner's
 * table uses, so a number in a lesson cannot drift from the calculation.
 */
export function ExampleLoads({ panel }: { panel: string }) {
  const info = FOOD_PLANT_PANELS.find((p) => p.id === panel);
  const loads = foodPlantLoads(panel, false);
  if (!info || loads.length === 0) throw new Error(`ExampleLoads: no such panel in the example facility: ${panel}`);
  const rows = loads.map((load) => ({ load, row: loadRow(load) }));
  const sum = summarizeLoads(rows.map((r) => r.row));
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">טבלת העומסים של {info.name}, מפעל הדוגמה</figcaption>
      <p className="mb-2 text-xs text-slate-600 md:hidden dark:text-slate-400">הטבלה רחבה מהמסך. גללו אותה הצידה כדי לראות את הערכים המחושבים.</p>
      <div role="region" aria-label={`טבלת העומסים של ${info.name}`} tabIndex={0} className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <table className="w-full min-w-[40rem] text-sm tabular-nums">
          <thead className="text-xs text-slate-600 dark:text-slate-400">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:text-start [&>th]:align-bottom [&>th]:font-semibold">
              <th scope="col">מזהה</th>
              <th scope="col">צרכן</th>
              <th scope="col">סוג</th>
              <th scope="col">כמות</th>
              <th scope="col">הספק נקוב, <Ltr>kW</Ltr></th>
              <th scope="col">נצילות</th>
              <th scope="col"><Ltr>cos φ</Ltr></th>
              <th scope="col">מקדם ביקוש</th>
              <th scope="col">זרם ליחידה, <Ltr>A</Ltr></th>
              <th scope="col"><Ltr>P</Ltr>, <Ltr>kW</Ltr></th>
              <th scope="col"><Ltr>Q</Ltr>, <Ltr>kvar</Ltr></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ load, row }) => (
              <tr key={load.id} className="border-t border-slate-200 dark:border-slate-800 [&>td]:px-2 [&>td]:py-1.5 [&>th]:px-2 [&>th]:py-1.5">
                <td><Ltr className="font-mono">{load.id}</Ltr></td>
                <th scope="row" className="text-start font-semibold">{load.name}</th>
                <td>{LOAD_KIND_LABELS[load.kind]}</td>
                <td>{load.quantity}</td>
                <td>{plain(load.ratedPowerKw)}</td>
                <td>{plain(load.efficiency)}</td>
                <td>{plain(load.powerFactor)}</td>
                <td>{plain(load.demandFactor)}</td>
                <td>{num(row.unitCurrent, 1)}</td>
                <td>{num(roundTo(row.demandKw, 1), 1)}</td>
                <td>{num(roundTo(row.demandKvar, 1), 1)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-900 font-bold dark:border-slate-300 [&>td]:px-2 [&>td]:py-2 [&>th]:px-2 [&>th]:py-2">
              <td />
              <th scope="row" className="text-start">סך הכול ללוח</th>
              <td colSpan={7} />
              <td>{num(sum.demandKw, 1)}</td>
              <td>{num(sum.demandKvar, 1)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-sm">
        <Ltr>S = {num(sum.apparentKva, 1)} kVA</Ltr> · <Ltr>cos φ = {num(sum.powerFactor, 2)}</Ltr> · זרם בהזנה ללוח <Ltr className="font-bold">{num(sum.current, 0)} A</Ltr>
      </p>
    </figure>
  );
}

const BUS_LABEL = { E: "חיוניים", N: "לא חיוניים" } as const;

/**
 * The panels of the example facility: which busbar feeds each one, the feeder's length and route, and the
 * demand current computed from the load table (a panel that feeds a sub-panel carries its loads too).
 */
export function ExamplePanels() {
  const rows = FOOD_PLANT_PANELS.map((panel) => {
    const sum = summarizeLoads(foodPlantLoads(panel.id, true).map(loadRow));
    return { panel, sum };
  });
  const essentialKw = roundTo(
    rows.filter((r) => r.panel.bus === "E" && r.panel.fedFrom.startsWith("MDB")).reduce((total, r) => total + r.sum.demandKw, 0),
    1,
  );
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">הלוחות של מפעל הדוגמה</figcaption>
      <p className="mb-2 text-xs text-slate-600 md:hidden dark:text-slate-400">הטבלה רחבה מהמסך. גללו אותה הצידה.</p>
      <div role="region" aria-label="הלוחות של מפעל הדוגמה" tabIndex={0} className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <table className="w-full min-w-[36rem] text-sm tabular-nums">
          <thead className="text-xs text-slate-600 dark:text-slate-400">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:text-start [&>th]:align-bottom [&>th]:font-semibold">
              <th scope="col">לוח</th>
              <th scope="col">מוזן מ</th>
              <th scope="col">פסי צבירה</th>
              <th scope="col">אורך ההזנה, <Ltr>m</Ltr></th>
              <th scope="col">תוואי</th>
              <th scope="col"><Ltr>P</Ltr> ביקוש, <Ltr>kW</Ltr></th>
              <th scope="col">זרם, <Ltr>A</Ltr></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ panel, sum }) => (
              <tr key={panel.id} className="border-t border-slate-200 dark:border-slate-800 [&>td]:px-2 [&>td]:py-1.5 [&>th]:px-2 [&>th]:py-1.5">
                <th scope="row" className="text-start font-semibold">{panel.name}</th>
                <td>{panel.fedFrom.startsWith("MDB") ? "הלוח הראשי" : FOOD_PLANT_PANELS.find((p) => p.id === panel.fedFrom)?.name ?? panel.fedFrom}</td>
                <td>{BUS_LABEL[panel.bus]}</td>
                <td>{panel.lengthM ?? "–"}</td>
                <td>{panel.install}</td>
                <td>{num(sum.demandKw, 1)}</td>
                <td className="font-bold">{num(sum.current, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm">
        סך הביקוש על פסי הצבירה החיוניים, לפני מקדם בו־זמניות: <Ltr className="font-bold">{num(essentialKw, 1)} kW</Ltr>. הביקוש והזרם של לוח שמזין לוח משנה כוללים את לוח המשנה.
      </p>
    </figure>
  );
}

/** The principle single-line diagram of the example facility's main board, drawn from the same panel data. */
export function ExampleSingleLine() {
  const feeders = FOOD_PLANT_PANELS.filter((p) => p.fedFrom.startsWith("MDB")).map((panel) => ({
    panel,
    current: summarizeLoads(foodPlantLoads(panel.id, true).map(loadRow)).current,
    sub: FOOD_PLANT_PANELS.filter((s) => s.fedFrom === panel.id),
  }));
  const essential = feeders.filter((f) => f.panel.bus === "E");
  const other = feeders.filter((f) => f.panel.bus === "N");
  const BUS_Y = 120;
  const slot = 74;
  const eX0 = 70;
  const eX1 = eX0 + essential.length * slot;
  const nX0 = eX1 + 50;
  const nX1 = nX0 + other.length * slot;
  const width = nX1 + 70;
  const short = (name: string) => (name.startsWith("ל-") ? name.split(" ")[0]! : "ישירים");
  const rest = (name: string) => (name.startsWith("ל-") ? name.split(" ").slice(1).join(" ").replace(/,.*$/, "") : "מהלוח הראשי");

  const drop = (f: (typeof feeders)[number], x: number) => (
    <g key={f.panel.id}>
      <line x1={x} y1={BUS_Y} x2={x} y2={BUS_Y + 44} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
      <rect x={x - 5} y={BUS_Y + 14} width="10" height="10" className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300" strokeWidth="1.5" />
      <rect x={x - 34} y={BUS_Y + 44} width="68" height="44" rx="5" className="fill-slate-900 dark:fill-slate-700" />
      <text x={x} y={BUS_Y + 60} textAnchor="middle" direction="rtl" className="fill-white text-[13px] font-bold">{short(f.panel.name)}</text>
      <text x={x} y={BUS_Y + 74} textAnchor="middle" direction="rtl" className="fill-slate-200 text-[11px]">{rest(f.panel.name)}</text>
      <text x={x} y={BUS_Y + 84} textAnchor="middle" className="fill-spark-300 font-mono text-[11px] font-bold">{num(f.current, 0)} A</text>
      {f.panel.lengthM !== null && (
        <text x={x + 8} y={BUS_Y + 38} className="fill-slate-600 font-mono text-[11px] dark:fill-slate-400">{f.panel.lengthM} m</text>
      )}
      {f.sub.map((s) => (
        <g key={s.id}>
          <line x1={x} y1={BUS_Y + 88} x2={x} y2={BUS_Y + 112} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <rect x={x - 34} y={BUS_Y + 112} width="68" height="30" rx="5" className="fill-slate-700 dark:fill-slate-600" />
          <text x={x} y={BUS_Y + 125} textAnchor="middle" direction="rtl" className="fill-white text-[12px] font-bold">{short(s.name)}</text>
          <text x={x} y={BUS_Y + 137} textAnchor="middle" className="fill-spark-300 font-mono text-[11px] font-bold">
            {num(summarizeLoads(foodPlantLoads(s.id, true).map(loadRow)).current, 0)} A
          </text>
        </g>
      ))}
    </g>
  );

  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">התרשים החד־קווי העקרוני של הלוח הראשי, מפעל הדוגמה</figcaption>
      <p className="mb-2 text-xs text-slate-600 md:hidden dark:text-slate-400">התרשים רחב מהמסך. גללו אותו הצידה: פסי הצבירה החיוניים והתא השמור לגנרטור נמצאים בצד שמאל.</p>
      <div role="region" aria-label="התרשים החד־קווי העקרוני של הלוח הראשי" tabIndex={0} className="overflow-x-auto rounded-xl bg-white p-2 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <svg
          viewBox={`0 0 ${width} 270`}
          style={{ minWidth: `${width}px` }}
          className="h-auto w-full [direction:ltr]"
          role="img"
          aria-label={`שנאי מזין דרך מפסק ראשי את פסי הצבירה הלא חיוניים, שמהם יוצאות ההזנות ל${other.map((f) => f.panel.name).join(", ")}. מפסק מצמד מחבר אותם לפסי הצבירה החיוניים, שמהם יוצאות ההזנות ל${essential.map((f) => f.panel.name).join(", ")}. לפסי הצבירה החיוניים שמור תא לגנרטור.`}
        >
          {/* busbars */}
          <line x1={eX0 - 30} y1={BUS_Y} x2={eX1 - 10} y2={BUS_Y} className="stroke-emerald-600" strokeWidth="5" strokeLinecap="round" />
          <line x1={nX0 - 10} y1={BUS_Y} x2={nX1 + 30} y2={BUS_Y} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="5" strokeLinecap="round" />
          <text x={(eX0 + eX1) / 2 - 20} y={BUS_Y - 10} textAnchor="middle" direction="rtl" className="fill-emerald-700 text-[12px] font-bold dark:fill-emerald-400">פסי צבירה חיוניים</text>
          <text x={(nX0 + nX1) / 2 - 20} y={BUS_Y - 10} textAnchor="middle" direction="rtl" className="fill-slate-700 text-[12px] font-bold dark:fill-slate-300">פסי צבירה לא חיוניים</text>
          {/* bus coupler */}
          <line x1={eX1 - 10} y1={BUS_Y} x2={nX0 - 10} y2={BUS_Y} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <rect x={(eX1 + nX0) / 2 - 15} y={BUS_Y - 5} width="10" height="10" className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300" strokeWidth="1.5" />
          <text x={(eX1 + nX0) / 2 - 10} y={BUS_Y + 20} textAnchor="middle" direction="rtl" className="fill-slate-700 text-[11px] dark:fill-slate-300">מפסק מצמד</text>
          {/* transformer incomer on the non-essential busbars */}
          <text x={nX1 + 10} y="14" textAnchor="middle" className="fill-slate-700 font-mono text-[11px] font-bold dark:fill-slate-300">22 kV</text>
          <line x1={nX1 + 10} y1="18" x2={nX1 + 10} y2="34" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <circle cx={nX1 + 10} cy="43" r="9" className="fill-none stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <circle cx={nX1 + 10} cy="55" r="9" className="fill-none stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <text x={nX1 + 24} y="52" direction="rtl" textAnchor="end" className="fill-slate-700 text-[11px] dark:fill-slate-300">שנאי</text>
          <line x1={nX1 + 10} y1="64" x2={nX1 + 10} y2={BUS_Y} className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" />
          <rect x={nX1 + 5} y="84" width="10" height="10" className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300" strokeWidth="1.5" />
          <text x={nX1 + 20} y="92" direction="rtl" textAnchor="end" className="fill-slate-700 text-[11px] dark:fill-slate-300">מפסק ראשי</text>
          {/* reserved generator cell on the essential busbars */}
          <circle cx={eX0 - 15} cy="50" r="11" className="fill-none stroke-slate-500" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={eX0 - 15} y="54" textAnchor="middle" className="fill-slate-600 font-mono text-[12px] font-bold dark:fill-slate-400">G</text>
          <line x1={eX0 - 15} y1="61" x2={eX0 - 15} y2={BUS_Y} className="stroke-slate-500" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={eX0} y="48" direction="rtl" textAnchor="end" className="fill-slate-600 text-[11px] dark:fill-slate-400">תא שמור לגנרטור</text>
          {essential.map((f, i) => drop(f, eX0 + 10 + i * slot))}
          {other.map((f, i) => drop(f, nX0 + 10 + i * slot))}
        </svg>
      </div>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        ליד כל לוח: הזרם לפי טבלת העומסים, ואורך ההזנה. חתכי הכבלים והזרמים הנקובים של המפסקים עוד לא מופיעים; הם ייקבעו ביחידות 7 ו-8.
      </p>
    </figure>
  );
}

/** Resistivity of a conductor at the insulation's maximum temperature, from the engine's own constants. */
export function ResistivityTable() {
  const rows = [
    { name: "נחושת", material: "copper" as const },
    { name: "אלומיניום", material: "aluminium" as const },
  ];
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">
        ההתנגדות הסגולית בטמפרטורה המרבית של הבידוד, <Ltr>Ω·mm²/m</Ltr>
      </figcaption>
      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <table className="w-full text-sm tabular-nums">
          <thead className="text-xs text-slate-600 dark:text-slate-400">
            <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold">
              <th scope="col">מוליך</th>
              <th scope="col">ב-<Ltr>20°C</Ltr></th>
              <th scope="col">בידוד <Ltr>70°C</Ltr></th>
              <th scope="col">בידוד <Ltr>90°C</Ltr></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.material} className="border-t border-slate-200 dark:border-slate-800 [&>td]:px-3 [&>td]:py-2 [&>th]:px-3 [&>th]:py-2">
                <th scope="row" className="text-start font-semibold">{r.name}</th>
                <td>{num(resistivityAt(r.material, 20), 4)}</td>
                <td>{num(resistivityAt(r.material, 70), 4)}</td>
                <td>{num(resistivityAt(r.material, 90), 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm">
        ההתנגדות לקילומטר: <Ltr className="font-mono">R = ρ / S · 1000</Ltr>, כאשר <Ltr>S</Ltr> הוא החתך ב-<Ltr>mm²</Ltr>.
      </p>
    </figure>
  );
}
