import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { can } from "@electricademy/auth";
import { FINAL_PROJECT_TRACK, hasLesson, isLessonPublic, requiredFeature, type Module } from "@electricademy/content";
import { SheetTable } from "@/components/final-project/SheetTable";
import { sheetProgress, sheetRows, type SheetDef } from "@/lib/projectSheets";
import { unitSheets } from "@/lib/sheetDefs";
import { getTrack } from "@/lib/edits/catalog";
import { seesHidden } from "@/lib/visibility";
import { loadRow, summarizeLoads, type LoadRowResult } from "@electricademy/calc";
import { Badge, buttonClass, Card, SectionHeading } from "@electricademy/ui";
import { Figure, Ltr } from "@/components/final-project/fields";
import { num, plain } from "@/components/final-project/format";
import { evaluateSaved } from "@/lib/circuitCard";
import { formatDate } from "@/lib/labels";
import { isCircuitStale, MAIN_BOARD_ID, panelLoads, subPanelIds, type ProjectFileData, type ProjectLoad } from "@/lib/projectFile";
import { readProjectFile } from "@/lib/projectFileStore";
import { getCurrentAccess, getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "תיק הפרויקט שלי" };

const LOADS_LESSON = "/tracks/final-project/loads/own-project#load-table";
const CARD_LESSON = "/tracks/final-project/circuit-card/hard-case-voltage-drop#circuit-card";

const VERDICT_WORD = { ok: "בתוך המפל שהוקצה", "over-budget": "חורג מהמפל שהוקצה", "over-limit": "המסלול מעל 3%" } as const;
const LOADING_WORD = { ok: "עומד", fail: "לא עומד", incomplete: "לא נבדק במלואו" } as const;

export default async function MyProjectPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?callbackUrl=/my-project");
  const [{ data }, access] = await Promise.all([readProjectFile(user.id), getCurrentAccess()]);
  const hasCourse = can(access, "final_project");

  const valid = (loads: readonly ProjectLoad[]) =>
    loads.flatMap((l): LoadRowResult[] => {
      try {
        return [loadRow(l)];
      } catch {
        return [];
      }
    });
  const total = summarizeLoads(valid(data.loads));
  const main = summarizeLoads(valid(data.loads), { simultaneity: data.simultaneity });
  const circuits = Object.values(data.circuits);
  const course = (await getTrack(FINAL_PROJECT_TRACK))!;
  const admin = await seesHidden();
  const sheetUnits = course.modules.flatMap((module) => {
    const sheets = unitSheets(module.slug).map((def) => ({ def, progress: sheetProgress(def, data) }));
    // A unit that is still being written has nowhere to fill its sheets in.
    const editor = module.lessons.find((l) => l.slug === "own-project");
    if (sheets.length === 0 || !editor || !(admin || isLessonPublic(course, module, editor)) || !hasLesson(course.slug, module.slug, editor.slug)) return [];
    return [{ module, sheets, open: can(access, requiredFeature(course, module)) }];
  });
  // The page follows the order of the units; the load table and the circuit cards are units 1 and 7.
  const place = (unit: string) => course.modules.findIndex((m) => m.slug === unit);
  const unitsBetween = (after: number, before: number) => sheetUnits.filter(({ module }) => place(module.slug) > after && place(module.slug) < before);
  const staleCount = circuits.filter((c) => isCircuitStale(data, c)).length;

  return (
    <div className="space-y-8">
      <SectionHeading
        level={1}
        title="תיק הפרויקט שלי"
        subtitle="הנתונים והתוצאות של הפרויקט שלך. כל יחידה בקורס קוראת מכאן וכותבת לכאן."
        action={
          <div className="flex flex-wrap gap-2">
            {(data.loads.length > 0 || circuits.length > 0 || Object.keys(data.sheets).length > 0) && (
              <Link href="/my-project/print" className={buttonClass("secondary")}>
                גרסה להדפסה
              </Link>
            )}
            <Link href="/tracks/final-project" className={buttonClass("secondary")}>
              לדף הקורס
            </Link>
          </div>
        }
      />

      {staleCount > 0 && (
        <p role="status" className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
          <strong>לבדוק מחדש:</strong> טבלת העומסים השתנתה אחרי ששמרתם {staleCount === 1 ? "כרטיס מעגל אחד" : `${staleCount} כרטיסי מעגל`}. הכרטיסים מסומנים למטה.
        </p>
      )}

      <SheetUnits units={unitsBetween(-1, place("loads"))} data={data} />

      <section aria-labelledby="loads-h" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="loads-h" className="text-xl font-bold">
              יחידה 1 · טבלת העומסים
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {data.loads.length === 0 ? "עוד לא מילאתם את הטבלה." : `${data.loads.length === 1 ? "שורה אחת" : `${data.loads.length} שורות`}, ${data.panels.length === 1 ? "לוח אחד" : `${data.panels.length} לוחות`}`}
            </p>
          </div>
          <Link href={LOADS_LESSON} className={buttonClass(data.loads.length === 0 ? "primary" : "secondary")}>
            {data.loads.length === 0 ? "למילוי הטבלה" : "לעריכת הטבלה"}
          </Link>
        </div>

        {data.loads.length > 0 && (
          <>
            <div role="region" aria-label="סיכום העומסים לפי לוח" tabIndex={0} className="overflow-x-auto rounded-(--radius-card) bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
              <table className="w-full min-w-[34rem] text-sm tabular-nums">
                <thead className="text-xs text-slate-600 dark:text-slate-400">
                  <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-semibold">
                    <th scope="col">לוח</th>
                    <th scope="col">צרכנים</th>
                    <th scope="col"><Ltr>P</Ltr> ביקוש, <Ltr>kW</Ltr></th>
                    <th scope="col"><Ltr>Q</Ltr> ביקוש, <Ltr>kvar</Ltr></th>
                    <th scope="col"><Ltr>S</Ltr>, <Ltr>kVA</Ltr></th>
                    <th scope="col"><Ltr>cos φ</Ltr></th>
                    <th scope="col">זרם בהזנה, <Ltr>A</Ltr></th>
                  </tr>
                </thead>
                <tbody>
                  {data.panels.map((p) => {
                    // A panel's feeder carries its own rows and those of the panels fed from it.
                    const rows = valid(panelLoads(data, p.id, p.id !== MAIN_BOARD_ID));
                    const s = summarizeLoads(rows);
                    const subs = p.id === MAIN_BOARD_ID ? 0 : subPanelIds(data.panels, p.id).length;
                    return (
                      <tr key={p.id} className="border-t border-slate-200 dark:border-slate-800 [&>td]:px-3 [&>td]:py-2 [&>th]:px-3 [&>th]:py-2">
                        <th scope="row" className="text-start font-bold">
                          {p.name}
                          {subs > 0 && <span className="block text-xs font-normal text-slate-600 dark:text-slate-400">כולל לוחות המשנה שלו</span>}
                        </th>
                        <td>{data.loads.filter((l) => l.panel === p.id).length}</td>
                        <td>{rows.length ? num(s.demandKw, 1) : "–"}</td>
                        <td>{rows.length ? num(s.demandKvar, 1) : "–"}</td>
                        <td>{rows.length ? num(s.apparentKva, 1) : "–"}</td>
                        <td>{rows.length && s.apparentKva > 0 ? num(s.powerFactor, 2) : "–"}</td>
                        <td className="font-bold">{rows.length ? num(s.current, 0) : "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Card className="space-y-3">
              <h3 className="font-bold">כל המתקן</h3>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Figure label="הספק מותקן" value={`${num(total.installedKw, 1)} kW`} />
                <Figure label="מקדם בו־זמניות" value={plain(data.simultaneity)} />
                <Figure label={<><Ltr>P</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKw, 1)} kW`} />
                <Figure label={<><Ltr>Q</Ltr> אחרי בו־זמניות</>} value={`${num(main.demandKvar, 1)} kvar`} />
                <Figure label={<>הספק מדומה <Ltr>S</Ltr></>} value={`${num(main.apparentKva, 1)} kVA`} />
                <Figure label={<Ltr>cos φ</Ltr>} value={main.apparentKva > 0 ? num(main.powerFactor, 2) : "–"} />
                <Figure label="זרם בהזנה הראשית" value={`${num(main.current, 0)} A`} />
              </dl>
              {data.simultaneityNote && <p className="text-sm">הנימוק למקדם הבו־זמניות: {data.simultaneityNote}</p>}
              <p className="text-xs text-slate-600 dark:text-slate-400">כל שורה מעוגלת ל-0.1, והסכום הוא סכום השורות המעוגלות.</p>
            </Card>
          </>
        )}
      </section>

      <SheetUnits units={unitsBetween(place("loads"), place("circuit-card"))} data={data} />

      <section aria-labelledby="cards-h" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="cards-h" className="text-xl font-bold">
              יחידה 7 · כרטיסי מעגל
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {circuits.length === 0 ? "עוד לא שמרתם כרטיס מעגל." : `${circuits.length === 1 ? "כרטיס אחד שמור" : `${circuits.length} כרטיסים שמורים`}. בכל כרטיס: העמסה ומפל מתח.`}
            </p>
          </div>
          {hasCourse ? (
            <Link href={CARD_LESSON} className={buttonClass("secondary")}>
              לכרטיס המעגל
            </Link>
          ) : (
            <Badge tone="pro">קורס בתשלום</Badge>
          )}
        </div>
        {circuits.length > 0 && (
          <ul className="grid gap-3 md:grid-cols-2">
            {circuits.map((c) => {
              const e = evaluateSaved(data, c);
              const stale = isCircuitStale(data, c);
              return (
                <li key={c.id}>
                  <Card className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold">
                        <Ltr className="font-mono text-sm text-slate-600 dark:text-slate-400">{c.id}</Ltr> {c.name}
                      </h3>
                      {stale && <span className="inline-flex shrink-0 items-center rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-slate-950">לבדוק מחדש</span>}
                    </div>
                    <p className="text-sm">
                      <Ltr>Ib = {plain(c.designCurrent)} A</Ltr> · <Ltr>In = {plain(c.ratedCurrent)} A</Ltr> · <Ltr>{plain(c.section)} mm²</Ltr> · <Ltr>{plain(c.lengthM)} m</Ltr>
                    </p>
                    {e ? (
                      <p className="text-sm">
                        העמסה: <strong>{e.loadingState ? LOADING_WORD[e.loadingState] : "לא נבדק"}</strong> · מפל מתח בקטע <Ltr className="font-bold">{num(e.drop.percent, 2)}%</Ltr>, במסלול עד סופו <Ltr className="font-bold">{num(e.pathPercent, 2)}%</Ltr>: <strong>{VERDICT_WORD[e.verdict]}</strong>
                      </p>
                    ) : (
                      <p className="text-sm">אי אפשר לחשב את הכרטיס מהנתונים השמורים. פתחו אותו ובדקו.</p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-400">נשמר ב-{formatDate(new Date(c.savedAt))}</p>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
        <SheetUnits units={sheetUnits.filter(({ module }) => module.slug === "circuit-card")} data={data} title="הגיליונות של היחידה" />
      </section>

      <SheetUnits units={unitsBetween(place("circuit-card"), Infinity)} data={data} />
    </div>
  );
}

interface SheetUnit {
  module: Module;
  sheets: { def: SheetDef; progress: ReturnType<typeof sheetProgress> }[];
  open: boolean;
}

/** The worksheets of some units, each unit folded with how much of it is filled in. */
function SheetUnits({ units, data, title }: { units: SheetUnit[]; data: ProjectFileData; title?: string }) {
  if (units.length === 0) return null;
  return (
    <div className="space-y-3">
      {units.map(({ module, sheets, open }) => (
        <details key={module.slug} className="rounded-(--radius-card) bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-x-3 px-4 py-2">
            {title ? (
              <h3 className="font-bold">{title}</h3>
            ) : (
              <h2 className="font-bold">
                יחידה {module.label} · {module.title}
              </h2>
            )}
            <span className="text-sm text-slate-600 dark:text-slate-400">{sheets.map(({ def, progress: p }) => (def.single ? (p.complete ? "מלא" : p.started ? "חלקי" : "ריק") : p.started ? `${p.complete}/${p.started} שורות מלאות` : "ריק")).join(" · ")}</span>
          </summary>
          <div className="space-y-5 border-t border-slate-200 p-4 dark:border-slate-800">
            {sheets.map(({ def, progress: p }) => (
              <div key={def.id} className="space-y-2">
                {title ? <h4 className="font-bold">{def.title}</h4> : <h3 className="font-bold">{def.title}</h3>}
                {p.started > 0 ? <SheetTable def={def} rows={sheetRows(data, def.id)} file={data} label={def.title} /> : <p className="text-sm">עוד לא מולא.</p>}
              </div>
            ))}
            {open ? (
              <Link href={`/tracks/final-project/${module.slug}/own-project`} className={buttonClass("secondary")}>
                למילוי ולעריכה
              </Link>
            ) : (
              <Badge tone="pro">קורס בתשלום</Badge>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
