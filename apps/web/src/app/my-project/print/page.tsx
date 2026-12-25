import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { DEVICE_LABELS, loadRow, roundTo, summarizeLoads, type LoadRowResult } from "@electricademy/calc";
import { FINAL_PROJECT_TRACK } from "@electricademy/content";
import { getTrack } from "@/lib/edits/catalog";
import { buttonClass } from "@electricademy/ui";
import { SheetTable } from "@/components/final-project/SheetTable";
import { sheetProgress, sheetRows } from "@/lib/projectSheets";
import { unitSheets } from "@/lib/sheetDefs";
import { Ltr } from "@/components/final-project/fields";
import { num, plain } from "@/components/final-project/format";
import { PrintButton } from "@/components/final-project/PrintButton";
import { evaluateSaved } from "@/lib/circuitCard";
import { formatDate } from "@/lib/labels";
import { isCircuitStale, LOAD_KIND_LABELS, MAIN_BOARD_ID, panelLoads, subPanelIds, type ProjectLoad } from "@/lib/projectFile";
import { readProjectFile } from "@/lib/projectFileStore";
import { getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "תיק הפרויקט להדפסה" };

const VERDICT_WORD = { ok: "בתוך המפל שהוקצה", "over-budget": "חורג מהמפל שהוקצה", "over-limit": "המסלול מעל 3%" } as const;
const LOADING_WORD = { ok: "עומד", fail: "לא עומד", incomplete: "לא נבדק במלואו" } as const;
const th = "border border-slate-400 px-1.5 py-1 text-start align-bottom font-semibold";
const td = "border border-slate-400 px-1.5 py-1 align-top";

/**
 * The learner's project file laid out for paper: the load table of every panel with its sums, the
 * installation's totals, and the saved circuit cards. Printed from the browser, or saved as a PDF.
 */
export default async function PrintProjectPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?callbackUrl=/my-project/print");
  const { data } = await readProjectFile(user.id);

  const rowOf = (l: ProjectLoad): LoadRowResult | null => {
    try {
      return loadRow(l);
    } catch {
      return null;
    }
  };
  const valid = (loads: ProjectLoad[]) => loads.flatMap((l) => rowOf(l) ?? []);
  const total = summarizeLoads(valid(data.loads));
  const main = summarizeLoads(valid(data.loads), { simultaneity: data.simultaneity });
  const circuits = Object.values(data.circuits);

  return (
    <div className="print-sheet mx-auto max-w-4xl space-y-8 text-sm print:max-w-none print:text-[10.5pt]">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/my-project" className={buttonClass("ghost")}>
          חזרה לתיק
        </Link>
        <PrintButton />
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold">תיק הפרויקט</h1>
        <p className="text-slate-700 dark:text-slate-300 print:text-black">
          {user.name ? `${user.name} · ` : ""}הופק מתיק הפרויקט ב-{formatDate(new Date())}
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">שיטת החישוב</h2>
        <ul className="list-disc space-y-1 ps-6">
          <li>ההספק הנקוב של מנוע הוא ההספק על הציר. ההספק החשמלי שלו הוא ההספק על הציר חלקי הנצילות.</li>
          <li>
            זרם נקוב ליחידה, בצרכן תלת־מופעי: <Ltr>In = P / (√3 · U · η · cos φ)</Ltr>. בצרכן חד־מופעי: <Ltr>In = P / (U · η · cos φ)</Ltr>.
          </li>
          <li>
            הספק בביקוש: <Ltr>Pd = n · P / η · kd</Ltr>, <Ltr>Qd = Pd · tan φ</Ltr>.
          </li>
          <li>
            כל שורה מעוגלת ל-<Ltr>0.1</Ltr>, והסכום הוא סכום השורות המעוגלות.
          </li>
          <li>הזרמים מחושבים בהנחה שהעומסים החד־מופעיים מחולקים שווה בין שלושת המופעים.</li>
        </ul>
      </section>

      {data.loads.length === 0 && <p>טבלת העומסים עוד ריקה.</p>}

      {data.panels.map((panel) => {
        const loads = data.loads.filter((l) => l.panel === panel.id);
        if (loads.length === 0) return null;
        const sum = summarizeLoads(valid(loads));
        const subs = panel.id === MAIN_BOARD_ID ? [] : subPanelIds(data.panels, panel.id);
        const feeder = summarizeLoads(valid(panelLoads(data, panel.id, true)));
        return (
          <section key={panel.id} className="space-y-2 break-inside-avoid">
            <h2 className="text-lg font-bold">טבלת עומסים: {panel.name}</h2>
            <div role="region" aria-label={`טבלת העומסים של ${panel.name}`} tabIndex={0} className="overflow-x-auto print:overflow-visible">
              <table className="w-full min-w-[46rem] border-collapse tabular-nums print:min-w-0">
                <thead>
                  <tr>
                    <th scope="col" className={th}>מזהה</th>
                    <th scope="col" className={th}>צרכן</th>
                    <th scope="col" className={th}>סוג</th>
                    <th scope="col" className={th}>כמות</th>
                    <th scope="col" className={th}>הספק נקוב, <Ltr>kW</Ltr></th>
                    <th scope="col" className={th}>נצילות</th>
                    <th scope="col" className={th}><Ltr>cos φ</Ltr></th>
                    <th scope="col" className={th}>מקדם ביקוש</th>
                    <th scope="col" className={th}>זרם ליחידה, <Ltr>A</Ltr></th>
                    <th scope="col" className={th}><Ltr>Pd</Ltr>, <Ltr>kW</Ltr></th>
                    <th scope="col" className={th}><Ltr>Qd</Ltr>, <Ltr>kvar</Ltr></th>
                    <th scope="col" className={th}>הנימוק למקדם הביקוש</th>
                  </tr>
                </thead>
                <tbody>
                  {loads.map((l) => {
                    const r = rowOf(l);
                    return (
                      <tr key={l.id}>
                        <td className={td}><Ltr>{l.id}</Ltr></td>
                        <th scope="row" className={`${td} text-start font-semibold`}>{l.name}</th>
                        <td className={td}>{LOAD_KIND_LABELS[l.kind]}{l.start ? `, ${l.start}` : ""}</td>
                        <td className={td}>{l.quantity}</td>
                        <td className={td}>{plain(l.ratedPowerKw)}</td>
                        <td className={td}>{plain(l.efficiency)}</td>
                        <td className={td}>{plain(l.powerFactor)}</td>
                        <td className={td}>{plain(l.demandFactor)}</td>
                        <td className={td}>{r ? num(r.unitCurrent, 1) : "–"}</td>
                        <td className={td}>{r ? num(roundTo(r.demandKw, 1), 1) : "–"}</td>
                        <td className={td}>{r ? num(roundTo(r.demandKvar, 1), 1) : "–"}</td>
                        <td className={td}>{l.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-bold">
                    <td className={td} />
                    <th scope="row" className={`${td} text-start`} colSpan={8}>סך הכול ללוח</th>
                    <td className={td}>{num(sum.demandKw, 1)}</td>
                    <td className={td}>{num(sum.demandKvar, 1)}</td>
                    <td className={td} />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p>
              <Ltr>S = √({num(sum.demandKw, 1)}² + {num(sum.demandKvar, 1)}²) = {num(sum.apparentKva, 1)} kVA</Ltr> · <Ltr>cos φ = {sum.apparentKva > 0 ? num(sum.powerFactor, 2) : "–"}</Ltr> · {subs.length > 0 ? "זרם הצרכנים של הלוח" : panel.id === MAIN_BOARD_ID ? "זרם המעגלים הישירים" : "זרם בהזנה ללוח"}: <Ltr className="font-bold">{num(sum.current, 0)} A</Ltr>
            </p>
            {subs.length > 0 && (
              <p>
                ההזנה ללוח נושאת גם את לוחות המשנה שלו ({subs.map((id) => data.panels.find((p) => p.id === id)?.name).join(", ")}): <Ltr>{num(feeder.demandKw, 1)} kW</Ltr>, <Ltr>{num(feeder.demandKvar, 1)} kvar</Ltr>, <Ltr>{num(feeder.apparentKva, 1)} kVA</Ltr>, זרם בהזנה ללוח: <Ltr className="font-bold">{num(feeder.current, 0)} A</Ltr>
              </p>
            )}
          </section>
        );
      })}

      {data.loads.length > 0 && (
        <section className="space-y-2 break-inside-avoid">
          <h2 className="text-lg font-bold">סיכום המתקן</h2>
          <ul className="list-disc space-y-1 ps-6">
            <li>הספק מותקן: <Ltr>{num(total.installedKw, 1)} kW</Ltr></li>
            <li>סכום הביקוש של כל הלוחות: <Ltr>{num(total.demandKw, 1)} kW</Ltr>, <Ltr>{num(total.demandKvar, 1)} kvar</Ltr></li>
            <li>
              מקדם בו־זמניות בין הלוחות: <Ltr>{plain(data.simultaneity)}</Ltr>
              {data.simultaneityNote ? `. הנימוק: ${data.simultaneityNote}` : ""}
            </li>
            <li>
              אחרי מקדם הבו־זמניות: <Ltr>{num(main.demandKw, 1)} kW</Ltr>, <Ltr>{num(main.demandKvar, 1)} kvar</Ltr>, <Ltr>{num(main.apparentKva, 1)} kVA</Ltr>, <Ltr>cos φ = {main.apparentKva > 0 ? num(main.powerFactor, 2) : "–"}</Ltr>, <Ltr className="font-bold">{num(main.current, 0)} A</Ltr>
            </li>
          </ul>
        </section>
      )}

      {circuits.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">כרטיסי מעגל: העמסה ומפל מתח</h2>
          <p>
            מפל המתח מחושב בהתנגדות המוליך בטמפרטורה המרבית של הבידוד, ועם היגב של <Ltr>0.08 Ω/km</Ltr>: <Ltr>ΔU = k · I · L · (R·cos φ + X·sin φ)</Ltr>, כאשר <Ltr>k = √3</Ltr> במעגל תלת־מופעי ו-<Ltr>k = 2</Ltr> במעגל חד־מופעי.
          </p>
          {circuits.map((c) => {
            const r = evaluateSaved(data, c);
            return (
              <div key={c.id} className="break-inside-avoid space-y-1 border border-slate-400 p-3">
                <h3 className="font-bold">
                  <Ltr>{c.id}</Ltr> · {c.name}
                  {isCircuitStale(data, c) && <span className="ms-2 font-normal">(טבלת העומסים השתנתה אחרי השמירה; לבדוק מחדש)</span>}
                </h3>
                <p>
                  זרם העבודה <Ltr>Ib = {plain(c.designCurrent)} A</Ltr>. מבטח: {DEVICE_LABELS[c.device]}, <Ltr>In = {plain(c.ratedCurrent)} A</Ltr>.
                </p>
                {r ? (
                  <>
                    <p>
                      כבל {c.material === "copper" ? "נחושת" : "אלומיניום"}, בידוד <Ltr>{c.insulation}°C</Ltr>, חתך <Ltr>{plain(c.section)} mm²</Ltr>, שיטת התקנה {r.method.code}: {r.method.description}.
                    </p>
                    <p>
                      <Ltr>Iz = {r.tabulatedAmpacity ?? "–"} A</Ltr> (תוספת שנייה, טבלה <Ltr>{r.tableLabel}</Ltr>). מקדם טמפרטורה <Ltr>{num(r.temperatureFactor, 2)}</Ltr> ל-<Ltr>{c.ambientC}°C</Ltr>, מקדם קיבוץ <Ltr>{num(r.groupingFactor, 2)}</Ltr>
                      {r.soilFactor !== 1 && <>, מקדם התנגדות האדמה <Ltr>{num(r.soilFactor, 2)}</Ltr></>}. <Ltr>I&apos;z = {r.correctedAmpacity ?? "–"} A</Ltr>.
                    </p>
                    {r.overload && (
                      <p>
                        העמסה: <Ltr>{plain(c.designCurrent)} A ≤ {plain(c.ratedCurrent)} A ≤ {plain(r.correctedAmpacity!)} A</Ltr>
                        {r.overload.trippingCurrent !== null && (
                          <>
                            , <Ltr>I2 = {plain(roundTo(r.overload.trippingCurrent, 1))} A ≤ 1.45 · I&apos;z = {num(r.overload.trippingLimit, 1)} A</Ltr>
                          </>
                        )}
                        . <strong>{r.loadingState ? LOADING_WORD[r.loadingState] : "לא נבדק"}</strong>.
                      </p>
                    )}
                    <p>
                      מפל מתח: אורך <Ltr>{plain(c.lengthM)} m</Ltr>, <Ltr>cos φ = {plain(c.powerFactor)}</Ltr>, <Ltr>R = {num(r.resistancePerKm, 4)} Ω/km</Ltr>. <Ltr>ΔU = {num(r.drop.volts, 2)} V = {num(r.drop.percent, 2)}%</Ltr>, מול <Ltr>{plain(c.dropBudgetPercent)}%</Ltr> שהוקצו לקטע. המסלול עד סוף הקטע: <Ltr>{num(r.upstreamPercent, 2)}% + {num(r.drop.percent, 2)}% = {num(r.pathPercent, 2)}%</Ltr>, מול <Ltr>3%</Ltr>. <strong>{VERDICT_WORD[r.verdict]}</strong>.
                    </p>
                  </>
                ) : (
                  <p>אי אפשר לחשב את הכרטיס מהנתונים השמורים.</p>
                )}
                <p>נימוק: {c.reason}</p>
              </div>
            );
          })}
        </section>
      )}

      {(await getTrack(FINAL_PROJECT_TRACK))!.modules.map((module) => {
        const sheets = unitSheets(module.slug).filter((def) => sheetProgress(def, data).started > 0);
        if (sheets.length === 0) return null;
        return (
          <section key={module.slug} className="space-y-3">
            <h2 className="text-lg font-bold">
              יחידה {module.label}: {module.title}
            </h2>
            {sheets.map((def) => (
              <div key={def.id} className="space-y-1">
                <h3 className="font-bold">{def.title}</h3>
                <SheetTable def={def} rows={sheetRows(data, def.id)} file={data} label={def.title} print />
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
