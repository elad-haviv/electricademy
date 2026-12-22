"use client";

import { useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  DEVICE_LABELS,
  IL_GROUPING_ARRANGEMENTS,
  IL_INSTALLATION_METHODS,
  ilMethod,
  ilRatings,
  ilReferenceTemperature,
  ilTabulatedTemperatures,
  IL_SOIL_RESISTIVITY_FACTORS,
  MAX_VOLTAGE_DROP_PERCENT,
  type DropVerdict,
} from "@electricademy/calc";
import { buttonClass, Card, cn } from "@electricademy/ui";
import { EXAMPLE_FEEDER_W7, panelDemand, tryEvaluateCircuit, type CircuitChoices, type CircuitEvaluation } from "@/lib/circuitCard";
import { saveCircuitCard } from "@/lib/projectFileActions";
import { circuitSchema, DEVICE_TYPES, isCircuitStale, type ProjectCircuit, type ProjectFileState } from "@/lib/projectFile";
import { Ltr, SelectField, TextField, toNumber } from "./fields";
import { num, plain } from "./format";

/**
 * The circuit card (unit 7): loading and voltage-drop checks of one circuit, with every computed value
 * shown beside its formula, its substitution and its source. The learner chooses the device, the
 * installation method, the factors and the section; nothing is picked for them.
 */

type Mode = "mine" | "example";
const MANUAL = "";

interface Form {
  id: string;
  name: string;
  sourcePanel: string | null;
  phases: 1 | 3;
  designCurrent: string;
  ratedCurrent: string;
  device: ProjectCircuit["device"];
  material: ProjectCircuit["material"];
  insulation: 70 | 90;
  method: string;
  ambientC: number;
  arrangement: string;
  circuits: number;
  spacing: number;
  soilResistivity: number;
  section: number;
  lengthM: string;
  powerFactor: string;
  dropBudgetPercent: string;
  reason: string;
  /** Loaded from a saved card: the learner has already done the first calculation themselves. */
  saved: boolean;
}

function fromChoices(c: CircuitChoices, extra: Pick<Form, "id" | "name" | "sourcePanel" | "reason" | "saved">): Form {
  return {
    ...extra,
    phases: c.phases,
    designCurrent: plain(c.designCurrent),
    ratedCurrent: plain(c.ratedCurrent),
    device: c.device,
    material: c.material,
    insulation: c.insulation,
    method: c.method,
    ambientC: c.ambientC,
    arrangement: c.grouping?.arrangement ?? MANUAL,
    circuits: c.grouping?.circuits ?? 2,
    spacing: c.grouping?.spacing ?? 0,
    soilResistivity: c.soilResistivity ?? 2.5,
    section: c.section,
    lengthM: plain(c.lengthM),
    powerFactor: plain(c.powerFactor),
    dropBudgetPercent: plain(c.dropBudgetPercent),
  };
}

const blankForm = (id: string): Form => ({
  id,
  name: "",
  sourcePanel: null,
  phases: 3,
  designCurrent: "",
  ratedCurrent: "",
  device: "adjustable",
  material: "copper",
  insulation: 90,
  method: "יד",
  ambientC: 35,
  arrangement: MANUAL,
  circuits: 2,
  spacing: 0,
  soilResistivity: 2.5,
  section: 16,
  lengthM: "",
  powerFactor: "",
  dropBudgetPercent: "",
  reason: "",
  saved: false,
});

function toChoices(f: Form): CircuitChoices {
  const buried = ilMethod(f.method).grouping === "buried-direct";
  return {
    phases: f.phases,
    designCurrent: toNumber(f.designCurrent),
    ratedCurrent: toNumber(f.ratedCurrent),
    device: f.device,
    material: f.material,
    insulation: f.insulation,
    method: f.method,
    ambientC: f.ambientC,
    grouping: f.arrangement === MANUAL ? null : { arrangement: f.arrangement, circuits: f.circuits, spacing: f.spacing },
    soilResistivity: buried ? f.soilResistivity : null,
    section: f.section,
    lengthM: toNumber(f.lengthM),
    powerFactor: toNumber(f.powerFactor),
    dropBudgetPercent: toNumber(f.dropBudgetPercent),
  };
}

const exampleForm = (): Form =>
  fromChoices(EXAMPLE_FEEDER_W7, { id: "W7", name: "הזנה ללוח ל-7, בית משאבות", sourcePanel: null, reason: "", saved: true });

function nextCircuitId(circuits: Record<string, ProjectCircuit>): string {
  for (let n = 1; n < 1000; n++) if (!circuits[`C-${n}`]) return `C-${n}`;
  return `C-${Date.now()}`;
}

const VERDICT: Record<DropVerdict, { word: string; tone: Tone }> = {
  ok: { word: "עומד", tone: "ok" },
  "over-budget": { word: "חורג מהמפל שקבעתם", tone: "warn" },
  "over-limit": { word: "לא עומד בתקנה", tone: "fail" },
};

type Tone = "ok" | "warn" | "fail" | "idle";
const TONE: Record<Tone, { box: string; badge: string; icon: string }> = {
  ok: { box: "ring-emerald-300 dark:ring-emerald-800", badge: "bg-emerald-700 text-white", icon: "✓" },
  warn: { box: "ring-amber-400 dark:ring-amber-700", badge: "bg-amber-300 text-slate-950", icon: "!" },
  fail: { box: "ring-rose-400 dark:ring-rose-700", badge: "bg-rose-700 text-white", icon: "✕" },
  idle: { box: "ring-slate-200 dark:ring-slate-800", badge: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100", icon: "…" },
};

export function CircuitCard({ initial, signedIn, loginHref }: { initial: ProjectFileState; signedIn: boolean; loginHref: string }) {
  const [file, setFile] = useState<ProjectFileState>(initial);
  const [mode, setMode] = useState<Mode>("mine");
  const [mine, setMine] = useState<Form>(() => {
    const first = Object.values(initial.data.circuits)[0];
    return first ? fromChoices(first, { id: first.id, name: first.name, sourcePanel: first.sourcePanel, reason: first.reason, saved: true }) : blankForm(nextCircuitId(initial.data.circuits));
  });
  const [example, setExample] = useState<Form>(exampleForm);
  const [guess, setGuess] = useState("");
  const [revealedMine, setRevealedMine] = useState(mine.saved);
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();
  const reasonId = useId();

  const f = mode === "mine" ? mine : example;
  const setF = (patch: Partial<Form>) => (mode === "mine" ? setMine((p) => ({ ...p, ...patch })) : setExample((p) => ({ ...p, ...patch })));
  const revealed = mode === "example" || revealedMine;

  const method = ilMethod(f.method);
  const sections = useMemo(() => ilRatings(f.insulation, method.table, f.material, f.phases).map(([s]) => s), [f.insulation, method.table, f.material, f.phases]);
  const arrangements = IL_GROUPING_ARRANGEMENTS.filter((a) => a.kind === method.grouping);
  const arrangement = arrangements.find((a) => a.id === f.arrangement);
  const temperatures = ilTabulatedTemperatures(f.insulation);

  const choices = toChoices(f);
  const numbersReady = [choices.designCurrent, choices.ratedCurrent, choices.lengthM, choices.powerFactor, choices.dropBudgetPercent].every((n) => Number.isFinite(n) && n > 0) && choices.powerFactor <= 1;
  const evaluated = numbersReady ? tryEvaluateCircuit(choices) : null;
  const r: CircuitEvaluation | null = evaluated?.ok ? evaluated.result : null;

  const savedCard = mode === "mine" ? file.data.circuits[f.id] : undefined;
  const stale = savedCard ? isCircuitStale(file.data, savedCard) : false;
  const panelNow = f.sourcePanel ? panelDemand(file.data, f.sourcePanel) : null;
  const panels = file.data.panels.flatMap((p) => {
    const d = panelDemand(file.data, p.id);
    return d ? [{ ...p, ...d }] : [];
  });

  /** Changing the method can leave choices that its tables do not hold; move them to valid ones. */
  function setMethod(id: string, insulation = f.insulation, material = f.material, phases = f.phases) {
    const m = ilMethod(id);
    const available = ilRatings(insulation, m.table, material, phases).map(([s]) => s);
    const patch: Partial<Form> = { method: id, insulation, material, phases };
    if (m.medium !== method.medium) patch.ambientC = ilReferenceTemperature(m.medium);
    if (!ilTabulatedTemperatures(insulation).includes(patch.ambientC ?? f.ambientC)) patch.ambientC = ilReferenceTemperature(m.medium);
    if (m.grouping !== method.grouping) patch.arrangement = MANUAL;
    if (available.length > 0 && !available.includes(f.section)) patch.section = available.find((s) => s >= f.section) ?? available[available.length - 1]!;
    setF(patch);
  }

  function pickSource(panelId: string) {
    if (panelId === MANUAL) return setF({ sourcePanel: null });
    const p = panels.find((x) => x.id === panelId);
    if (!p) return;
    setF({ sourcePanel: p.id, designCurrent: plain(p.current), powerFactor: plain(p.powerFactor), name: f.name.trim() ? f.name : `הזנה: ${p.name}` });
  }

  function loadCard(id: string) {
    const c = file.data.circuits[id];
    setTouched(false);
    setStatus("");
    setGuess("");
    if (c) {
      setMine(fromChoices(c, { id: c.id, name: c.name, sourcePanel: c.sourcePanel, reason: c.reason, saved: true }));
      setRevealedMine(true);
    } else {
      setMine(blankForm(nextCircuitId(file.data.circuits)));
      setRevealedMine(false);
    }
  }

  const draft = circuitSchema.omit({ loadsRevision: true, savedAt: true }).safeParse({ id: f.id, name: f.name, sourcePanel: f.sourcePanel, reason: f.reason, ...choices });
  const errors: Partial<Record<keyof ProjectCircuit, string>> = {};
  if (!draft.success) {
    for (const issue of draft.error.issues) {
      const key = issue.path[0] as keyof ProjectCircuit | undefined;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }
  const err = (key: keyof ProjectCircuit) => (touched ? errors[key] : undefined);

  function save() {
    setTouched(true);
    if (!draft.success) return setStatus("יש שדות שצריך לתקן לפני השמירה.");
    if (!r) return setStatus("אי אפשר לשמור כרטיס שהחישוב שלו לא הושלם.");
    if (!signedIn) return setStatus("כדי לשמור את הכרטיס בתיק צריך להתחבר.");
    startTransition(async () => {
      const result = await saveCircuitCard({ baseRevision: file.revision, circuit: draft.data });
      if (result.ok) {
        setFile(result.state);
        setMine((p) => ({ ...p, saved: true }));
        setStatus("הכרטיס נשמר בתיק הפרויקט.");
      } else {
        if (result.state) setFile(result.state);
        setStatus(result.message);
      }
    });
  }

  async function copyCard() {
    if (!r) return;
    const o = r.overload;
    const lines = [
      `כרטיס מעגל ${f.id}: ${f.name}`,
      `זרם העבודה Ib = ${plain(choices.designCurrent)} A. מבטח: ${DEVICE_LABELS[f.device]}, In = ${plain(choices.ratedCurrent)} A.`,
      `כבל: ${f.material === "copper" ? "נחושת" : "אלומיניום"}, בידוד ${f.insulation}°C, חתך ${plain(f.section)} mm², שיטת התקנה ${method.code}: ${method.description}.`,
      `Iz = ${r.tabulatedAmpacity ?? "–"} A (תוספת שנייה, טבלה ${r.tableLabel}). מקדם טמפרטורה ${num(r.temperatureFactor, 2)}, מקדם קיבוץ ${num(r.groupingFactor, 2)}${r.soilFactor !== 1 ? `, מקדם קרקע ${num(r.soilFactor, 2)}` : ""}. I'z = ${r.correctedAmpacity ?? "–"} A.`,
      o ? `העמסה: Ib ≤ In ≤ I'z: ${plain(choices.designCurrent)} ≤ ${plain(choices.ratedCurrent)} ≤ ${r.correctedAmpacity} A. I2 = ${o.trippingCurrent === null ? "–" : plain(o.trippingCurrent)} A ≤ 1.45·I'z = ${num(o.trippingLimit, 1)} A. ${r.loadingOk ? "עומד." : "לא עומד."}` : "",
      `מפל מתח: אורך ${plain(choices.lengthM)} m, cos φ ${plain(choices.powerFactor)}, R = ${num(r.resistancePerKm, 4)} Ω/km ב-${f.insulation}°C, X = 0.08 Ω/km. ΔU = ${num(r.drop.volts, 2)} V = ${num(r.drop.percent, 2)}%. המפל שהוקצה: ${plain(choices.dropBudgetPercent)}%. ${VERDICT[r.verdict].word}.`,
      `נימוק: ${f.reason.trim()}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setStatus("הכרטיס הועתק. הדביקו אותו בספר הפרויקט.");
    } catch {
      setStatus("ההעתקה לא הצליחה בדפדפן הזה.");
    }
  }

  const guessValue = toNumber(guess);
  const guessOk = r ? Math.abs(guessValue - r.drop.percent) <= 0.05 : false;
  const loadingTone: Tone = !r || !r.overload ? "idle" : r.loadingOk ? "ok" : "fail";
  const dropTone: Tone = r && revealed ? VERDICT[r.verdict].tone : "idle";
  const savedCards = Object.values(file.data.circuits);
  const k = f.phases === 3 ? "√3" : "2";
  const kNum = f.phases === 3 ? "1.732" : "2";
  const volts = f.phases === 3 ? 400 : 230;
  const sinPhi = numbersReady ? Math.sqrt(1 - choices.powerFactor ** 2) : Number.NaN;

  return (
    <section className="lesson-widget my-8 space-y-4" aria-label="כרטיס מעגל">
      <div role="group" aria-label="איזה מעגל מוצג" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(["mine", "example"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setStatus("");
            }}
            className={cn("min-h-11 rounded-lg px-3 text-sm font-semibold", mode === m ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100" : "text-slate-700 dark:text-slate-300")}
          >
            {m === "mine" ? "המעגל שלי" : "דוגמה: הזנה W7"}
          </button>
        ))}
      </div>

      {mode === "example" ? (
        <p className="rounded-xl bg-brand-50 p-3 text-sm ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
          ארגז חול: ההזנה לבית המשאבות במפעל הדוגמה, עם החתך שנבחר לפי העמסה בלבד. שנו את החתך וראו מה קורה. שום דבר כאן לא נשמר ולא נכנס לספר שלך.
        </p>
      ) : (
        <>
          {!signedIn && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900">
              אתם לא מחוברים, ולכן הכרטיס לא יישמר.{" "}
              <Link href={loginHref} className="font-semibold text-brand-700 underline dark:text-brand-300">
                התחברות
              </Link>
            </p>
          )}
          {savedCards.length > 0 && (
            <SelectField
              label="הכרטיס המוצג"
              value={file.data.circuits[f.id] ? f.id : MANUAL}
              options={[...savedCards.map((c) => ({ value: c.id, label: `${c.id} · ${c.name}` })), { value: MANUAL, label: "מעגל חדש" }]}
              onChange={loadCard}
            />
          )}
          {stale && (
            <div role="status" className="rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
              <p className="font-bold">לבדוק מחדש: טבלת העומסים השתנתה אחרי ששמרתם את הכרטיס.</p>
              {panelNow && plain(panelNow.current) !== f.designCurrent ? (
                <p className="mt-1">
                  זרם הלוח בטבלה עכשיו <Ltr className="font-bold">{plain(panelNow.current)} A</Ltr>, ובכרטיס <Ltr className="font-bold">{f.designCurrent} A</Ltr>.{" "}
                  <button type="button" onClick={() => setF({ designCurrent: plain(panelNow.current), powerFactor: plain(panelNow.powerFactor) })} className="font-semibold text-brand-700 underline dark:text-brand-300">
                    עדכון הזרם מהטבלה
                  </button>
                </p>
              ) : (
                <p className="mt-1">עברו על הנתונים, ושמרו שוב כדי לאשר שהכרטיס עדכני.</p>
              )}
            </div>
          )}
        </>
      )}

      <Card className="space-y-3">
        <Heading n={1}>זרם העבודה והמבטח</Heading>
        {mode === "mine" && panels.length > 0 && (
          <SelectField
            label="מאיפה זרם העבודה"
            value={f.sourcePanel ?? MANUAL}
            options={[...panels.map((p) => ({ value: p.id, label: `${p.name}: ${plain(p.current)} A` })), { value: MANUAL, label: "מעגל אחר, בהקלדה" }]}
            onChange={pickSource}
            hint="בחרו לוח, והזרם וגורם ההספק של ההזנה אליו יילקחו מטבלת העומסים שמילאתם ביחידה 1."
          />
        )}
        <TextField label="שם המעגל" value={f.name} onChange={(v) => setF({ name: v })} numeric={false} error={err("name")} disabled={mode === "example"} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={<>זרם העבודה <Ltr>Ib</Ltr>, <Ltr>A</Ltr></>}
            value={f.designCurrent}
            onChange={(v) => setF({ designCurrent: v })}
            error={err("designCurrent")}
            disabled={f.sourcePanel !== null}
            hint={f.sourcePanel !== null ? "מטבלת העומסים" : "זרם העבודה הממושך המרבי"}
          />
          <SelectField label="מופעים" value={f.phases} options={[{ value: 3, label: "תלת־מופעי, 400 וולט" }, { value: 1, label: "חד־מופעי, 230 וולט" }]} onChange={(v) => setMethod(f.method, f.insulation, f.material, v)} />
          <SelectField label="סוג המבטח" value={f.device} options={DEVICE_TYPES.map((d) => ({ value: d, label: DEVICE_LABELS[d] }))} onChange={(v) => setF({ device: v })} className="col-span-2" />
          <TextField label={<>הזרם הנקוב או הכיוונון <Ltr>In</Ltr>, <Ltr>A</Ltr></>} value={f.ratedCurrent} onChange={(v) => setF({ ratedCurrent: v })} error={err("ratedCurrent")} className="col-span-2" />
        </div>
      </Card>

      <Card className="space-y-3">
        <Heading n={2}>הכבל</Heading>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="חומר המוליך" value={f.material} options={[{ value: "copper", label: "נחושת" }, { value: "aluminium", label: "אלומיניום" }]} onChange={(v) => setMethod(f.method, f.insulation, v)} />
          <SelectField label="בידוד" value={f.insulation} options={[{ value: 90, label: "90°C, כמו XLPE" }, { value: 70, label: "70°C, כמו PVC" }]} onChange={(v) => setMethod(f.method, v)} />
          <SelectField
            label="שיטת ההתקנה"
            value={f.method}
            options={IL_INSTALLATION_METHODS.map((m) => ({ value: m.id, label: `${m.code} · ${m.description}` }))}
            onChange={(v) => setMethod(v)}
            hint="לפי התוספת השלישית לתקנות העמסה והגנה."
            className="col-span-2"
          />
          <SelectField
            label={method.medium === "ground" ? "טמפרטורת האדמה" : "טמפרטורת האוויר"}
            value={f.ambientC}
            options={temperatures.map((t) => ({ value: t, label: `${t}°C` }))}
            onChange={(v) => setF({ ambientC: v })}
            hint={`הטבלאות חושבו ל-${ilReferenceTemperature(method.medium)}°C.`}
          />
          <SelectField label={<>החתך, <Ltr>mm²</Ltr></>} value={f.section} options={(sections.length > 0 ? sections : [f.section]).map((s) => ({ value: s, label: `${plain(s)}` }))} onChange={(v) => setF({ section: v })} />
          <SelectField
            label="קיבוץ עם מעגלים אחרים"
            value={f.arrangement}
            options={[{ value: MANUAL, label: "מעגל יחיד, בלי קיבוץ" }, ...arrangements.map((a) => ({ value: a.id, label: a.label }))]}
            onChange={(v) => {
              const a = arrangements.find((x) => x.id === v);
              setF({ arrangement: v, circuits: a ? Math.max(2, a.rows[0]![0]) : 2, spacing: 0 });
            }}
            className="col-span-2"
          />
          {arrangement && (
            <>
              <SelectField label="מספר המעגלים בקבוצה" value={f.circuits} options={arrangement.rows.filter(([n]) => n >= 2).map(([n]) => ({ value: n, label: String(n) }))} onChange={(v) => setF({ circuits: v })} />
              {arrangement.spacings.length > 1 && (
                <SelectField label="המרווח ביניהם" value={f.spacing} options={arrangement.spacings.map((s, i) => ({ value: i, label: s }))} onChange={(v) => setF({ spacing: v })} />
              )}
            </>
          )}
          {method.grouping === "buried-direct" && (
            <SelectField
              label={<>התנגדות תרמית של האדמה, <Ltr>K·m/W</Ltr></>}
              value={f.soilResistivity}
              options={IL_SOIL_RESISTIVITY_FACTORS.map(([v]) => ({ value: v, label: plain(v) }))}
              onChange={(v) => setF({ soilResistivity: v })}
              className="col-span-2"
            />
          )}
        </div>

        {r ? (
          <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <dl className="space-y-1.5">
            <Row label={<>זרם מתמיד מרבי <Ltr>Iz</Ltr></>} source={`תוספת שנייה, טבלה ${r.tableLabel}`} value={r.tabulatedAmpacity === null ? "אין ערך בטבלה" : `${r.tabulatedAmpacity} A`} />
            <Row label={`מקדם טמפרטורה, ${f.ambientC}°C`} source={`תוספת ראשונה, טבלה ${r.temperatureTable}`} value={num(r.temperatureFactor, 2)} />
            <Row label="מקדם קיבוץ" source={arrangement ? arrangement.label.replace(/^.*\((.*)\)$/, "תוספת ראשונה, $1") : "מעגל יחיד"} value={num(r.groupingFactor, 2)} />
            {method.grouping === "buried-direct" && <Row label="מקדם התנגדות האדמה" source="תוספת ראשונה, טבלה 3" value={num(r.soilFactor, 2)} />}
            <div className="flex items-baseline justify-between gap-3 border-t border-slate-300 pt-1.5 font-bold dark:border-slate-600">
              <dt>
                זרם מתמיד מרבי מתוקן <Ltr>I&apos;z</Ltr>
              </dt>
              <dd>
                <Ltr className="font-mono">{r.correctedAmpacity === null ? "–" : `${plain(r.correctedAmpacity)} A`}</Ltr>
              </dd>
            </div>
            </dl>
            {r.tabulatedAmpacity !== null && (
              <p dir="ltr" className="text-start font-mono text-xs text-slate-600 dark:text-slate-400">
                I&apos;z = Iz · c = {r.tabulatedAmpacity} · {num(r.temperatureFactor, 2)} · {num(r.groupingFactor, 2)}
                {r.soilFactor !== 1 ? ` · ${num(r.soilFactor, 2)}` : ""}
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-400">
            {evaluated && !evaluated.ok ? "הבחירה הזאת מחוץ לטבלאות התקנות. בחרו טמפרטורה או מספר מעגלים שהטבלה מכילה." : "הזרם המתמיד המרבי יוצג אחרי שתמלאו את זרם העבודה, המבטח ונתוני מפל המתח."}
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <Heading n={3}>מפל מתח</Heading>
        <div className="grid grid-cols-2 gap-3">
          <TextField label={<>אורך הקו, <Ltr>m</Ltr></>} value={f.lengthM} onChange={(v) => setF({ lengthM: v })} error={err("lengthM")} hint="בכיוון אחד" />
          <TextField label={<Ltr>cos φ</Ltr>} value={f.powerFactor} onChange={(v) => setF({ powerFactor: v })} error={err("powerFactor")} disabled={f.sourcePanel !== null} hint={f.sourcePanel !== null ? "מטבלת העומסים" : undefined} />
          <TextField
            label={<>המפל שאתם מקצים לקטע הזה, <Ltr>%</Ltr></>}
            value={f.dropBudgetPercent}
            onChange={(v) => setF({ dropBudgetPercent: v })}
            error={err("dropBudgetPercent")}
            hint="החלטת תכנון שלכם, לא דרישה של התקנות. התקנות קובעות רק את הסך הכול."
            className="col-span-2"
          />
        </div>

        {!revealed ? (
          <div className="space-y-2 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
            <p className="text-sm font-semibold">לפני שהחישוב מוצג, חשבו בעצמכם: מה מפל המתח בקטע הזה, באחוזים?</p>
            <div className="flex items-end gap-2">
              <TextField label={<>מפל המתח שחישבתם, <Ltr>%</Ltr></>} value={guess} onChange={setGuess} className="flex-1" />
              <button type="button" disabled={!r || !Number.isFinite(guessValue)} onClick={() => setRevealedMine(true)} className={buttonClass("secondary", "min-h-11")}>
                בדיקה
              </button>
            </div>
            {!r && <p className="text-xs text-slate-600 dark:text-slate-400">קודם ממלאים את נתוני המעגל והכבל.</p>}
          </div>
        ) : (
          r && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              {mode === "mine" && guess !== "" && (
                <p className={cn("text-sm font-bold", guessOk ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200")}>
                  {guessOk ? "נכון, זה גם מה שהחישוב כאן נותן." : `חישבתם ${plain(guessValue)}%. השוו את החישוב שלכם להצבה שלמטה, שורה אחרי שורה.`}
                </p>
              )}
              <div dir="ltr" className="space-y-1 text-start font-mono text-sm leading-relaxed">
                <p>ΔU = {k} · I · L · (R·cos φ + X·sin φ)</p>
                <p className="text-slate-600 dark:text-slate-400">
                  R = {num(r.resistancePerKm, 4)} Ω/km ({f.material === "copper" ? "Cu" : "Al"}, {f.insulation}°C) · X = 0.08 Ω/km
                </p>
                <p>
                  ΔU = {kNum} · {plain(choices.designCurrent)} · {plain(choices.lengthM / 1000)} · ({num(r.resistancePerKm, 4)}·{plain(choices.powerFactor)} + 0.08·{num(sinPhi, 3)})
                </p>
                <p className="font-bold">ΔU = {num(r.drop.volts, 2)} V</p>
                <p className="font-bold">
                  ΔU% = {num(r.dropVolts3, 3)} / {volts} · 100 = {num(r.drop.percent, 2)}%
                </p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                ההתנגדות מחושבת בטמפרטורה המרבית של הבידוד, וההיגב נלקח בחשבון. זו שיטת החישוב של הקורס; כתבו אותה בספר.
              </p>
            </div>
          )
        )}
      </Card>

      <Card className="space-y-3">
        <Heading n={4}>הבדיקות</Heading>

        <Check title="העמסה" tone={loadingTone} word={loadingTone === "idle" ? "חסר נתון" : loadingTone === "ok" ? "עומד" : "לא עומד"}>
          {r?.overload ? (
            <>
              <Line ok={r.overload.designWithinRated && r.overload.ratedWithinAmpacity}>
                Ib ≤ In ≤ I&apos;z : {plain(choices.designCurrent)} A {r.overload.designWithinRated ? "≤" : ">"} {plain(choices.ratedCurrent)} A {r.overload.ratedWithinAmpacity ? "≤" : ">"} {plain(r.correctedAmpacity!)} A
              </Line>
              {r.overload.trippingCurrent !== null ? (
                <Line ok={r.overload.trippingWithinLimit}>
                  I2 ≤ 1.45·I&apos;z : {num(r.trippingFactor!, 2)}·{plain(choices.ratedCurrent)} = {plain(Number(r.overload.trippingCurrent.toFixed(1)))} A {r.overload.trippingWithinLimit ? "≤" : ">"} {num(r.overload.trippingLimit, 1)} A
                </Line>
              ) : (
                <p className="text-sm">בטבלה שבתקנה 6(א) אין ערך של <Ltr>I2</Ltr> לנתיך בזרם הזה, ולכן הבדיקה לא הושלמה.</p>
              )}
              {r.smallSectionLimit !== null && (
                <Line ok={choices.ratedCurrent <= r.smallSectionLimit}>
                  6(ו) : In ≤ {r.smallSectionLimit} A : {plain(choices.ratedCurrent)} A {choices.ratedCurrent <= r.smallSectionLimit ? "≤" : ">"} {r.smallSectionLimit} A
                </Line>
              )}
              {!r.overload.designWithinRated && <p className="text-sm">זרם העבודה גדול מהזרם הנקוב של המבטח, ולכן המבטח יפעל גם בעבודה רגילה.</p>}
              {!r.overload.ratedWithinAmpacity && <p className="text-sm">המבטח גדול מהזרם שהכבל רשאי לשאת, ולכן לא יגן עליו מפני העמסת יתר.</p>}
              {r.overload.trippingCurrent !== null && !r.overload.trippingWithinLimit && <p className="text-sm">זרם הבדיקה הגבוה של המבטח גדול מ-1.45 מהזרם המתמיד המרבי המתוקן של הכבל.</p>}
              {r.smallSectionLimit !== null && choices.ratedCurrent > r.smallSectionLimit && (
                <p className="text-sm">
                  לחתך <Ltr>{plain(f.section)} mm²</Ltr> בבידוד <Ltr>70°C</Ltr> תקנה 6(ו) מגבילה את המבטח ל-<Ltr>{r.smallSectionLimit} A</Ltr>.
                </p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-400">
                המקור:{" "}
                <Link href="/law/conductor-loading-and-protection#s-6" className="font-semibold text-brand-700 underline dark:text-brand-300">
                  תקנות העמסה והגנה, תקנה 6
                </Link>
              </p>
            </>
          ) : (
            <p className="text-sm">{r ? "בטבלה אין ערך לחתך ולחומר שבחרתם בשיטת ההתקנה הזאת." : "ממלאים קודם את נתוני המעגל והכבל."}</p>
          )}
        </Check>

        <Check title="מפל מתח" tone={dropTone} word={r && revealed ? VERDICT[r.verdict].word : "חסר נתון"}>
          {r && revealed ? (
            <>
              <Line ok={r.drop.percent <= choices.dropBudgetPercent}>
                ΔU ≤ {plain(choices.dropBudgetPercent)}% : {num(r.drop.percent, 2)}% {r.drop.percent <= choices.dropBudgetPercent ? "≤" : ">"} {plain(choices.dropBudgetPercent)}%
              </Line>
              <Line ok={r.drop.percent <= MAX_VOLTAGE_DROP_PERCENT}>
                ΔU ≤ {MAX_VOLTAGE_DROP_PERCENT}% : {num(r.drop.percent, 2)}% {r.drop.percent <= MAX_VOLTAGE_DROP_PERCENT ? "≤" : ">"} {MAX_VOLTAGE_DROP_PERCENT}%
              </Line>
              {r.verdict === "ok" && (
                <p className="text-sm">
                  הקטע בתוך המפל שהקציתם. לשאר המסלול נשארים <Ltr className="font-bold">{num(r.remainingPercent, 2)}%</Ltr> מתוך 3% שבתקנה.
                </p>
              )}
              {r.verdict === "over-budget" && (
                <p className="text-sm">
                  הקטע לבדו בתוך 3% שבתקנה, אבל חורג מהמפל שהקציתם לו. לשאר המסלול נשארים <Ltr className="font-bold">{num(r.remainingPercent, 2)}%</Ltr>. אפשר להגדיל את החתך, או לשנות את החלוקה ולנמק.
                </p>
              )}
              {r.verdict === "over-limit" && <p className="text-sm">הקטע הזה לבדו כבר מעל 3% שבתקנה 2(ה), עוד לפני שאר המסלול. מגדילים את החתך.</p>}
              <p className="text-xs text-slate-600 dark:text-slate-400">
                להשוואה, הנוסחה המקוצרת (מוליכות ב-<Ltr>20°C</Ltr>, בלי היגב) נותנת <Ltr className="font-bold">{num(r.shortPercent, 2)}%</Ltr>. היא מקלה, ולכן בקורס לא בודקים לפיה.
              </p>
            </>
          ) : (
            <p className="text-sm">{r ? "קודם מחשבים לבד את מפל המתח, בסעיף 3." : "ממלאים קודם את נתוני המעגל והכבל."}</p>
          )}
        </Check>

        <Check title="קצר בקצה הקו ועמידה תרמית" tone="idle" word="בשיעור הבא">
          <p className="text-sm">חסר: זרם הקצר המזערי בקצה הקו. ממלאים בשיעור על הקצר בקצה הקו.</p>
        </Check>
        <Check title="לולאת התקלה וזמן הניתוק" tone="idle" word="בשיעור הבא">
          <p className="text-sm">חסר: עכבת לולאת התקלה. ממלאים בשיעור על לולאת התקלה.</p>
        </Check>
      </Card>

      {mode === "mine" && (
        <Card className="space-y-3">
          <Heading n={5}>הנימוק והשמירה</Heading>
          <div>
            <label htmlFor={reasonId} className="mb-1 block text-sm font-semibold">
              למה בחרתם את החתך ואת המבטח האלה? הנימוק נכנס לספר הפרויקט.
            </label>
            <textarea
              id={reasonId}
              rows={3}
              value={f.reason}
              onChange={(e) => setF({ reason: e.target.value })}
              aria-invalid={err("reason") ? true : undefined}
              aria-describedby={err("reason") ? `${reasonId}-e` : undefined}
              className={cn(
                "w-full rounded-xl px-3 py-2 text-base outline-none focus:ring-2 focus:ring-brand-600 dark:focus:ring-brand-300",
                err("reason") ? "bg-rose-50 ring-2 ring-rose-700 dark:bg-rose-950/40 dark:ring-rose-400" : "bg-white ring-1 ring-control dark:bg-slate-950 dark:ring-control-dark",
              )}
            />
            {err("reason") && (
              <p id={`${reasonId}-e`} className="mt-1 text-xs font-bold text-rose-800 dark:text-rose-200">
                {err("reason")}
              </p>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" disabled={pending} onClick={save} className={buttonClass("primary", "min-h-12")}>
              {pending ? "שומר…" : "שמירה לתיק"}
            </button>
            <button type="button" disabled={!r || !draft.success} onClick={copyCard} className={buttonClass("secondary", "min-h-12")}>
              העתקת הכרטיס לספר
            </button>
          </div>
        </Card>
      )}

      <p role="status" aria-atomic="true" className="min-h-5 text-sm font-semibold text-slate-700 dark:text-slate-300">
        {status}
      </p>
    </section>
  );
}

function Heading({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 font-bold">
      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-slate-100 dark:text-slate-900">
        {n}
      </span>
      {children}
    </h3>
  );
}

function Row({ label, source, value }: { label: React.ReactNode; source: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt>
        {label}
        <span className="block text-xs text-slate-600 dark:text-slate-400">{source}</span>
      </dt>
      <dd>
        <Ltr className="font-mono font-bold">{value}</Ltr>
      </dd>
    </div>
  );
}

function Check({ title, tone, word, children }: { title: string; tone: Tone; word: string; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <div className={cn("space-y-1.5 rounded-xl p-3 ring-1", t.box)}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">{title}</h4>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", t.badge)}>
          <span aria-hidden>{t.icon}</span>
          {word}
        </span>
      </div>
      {children}
    </div>
  );
}

function Line({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p className="flex items-baseline gap-2 text-sm">
      <span aria-hidden className={cn("font-bold", ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
        {ok ? "✓" : "✕"}
      </span>
      <span className="sr-only">{ok ? "מתקיים:" : "לא מתקיים:"}</span>
      <bdi dir="ltr" className="min-w-0 font-mono tabular-nums">
        {children}
      </bdi>
    </p>
  );
}
