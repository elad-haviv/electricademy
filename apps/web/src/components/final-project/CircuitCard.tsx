"use client";

import { useId, useState, useTransition } from "react";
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
  roundTo,
  type DropVerdict,
} from "@electricademy/calc";
import { buttonClass, Card, cn } from "@electricademy/ui";
import { attempt, checkPath, diagnoseDropGuess, evaluateAmpacity, evaluateDrop, evaluateLoading, EXAMPLE_FEEDER_W7, panelDemand, upstreamDrop, type CircuitChoices, type LoadingState } from "@/lib/circuitCard";
import { saveCircuitCard } from "@/lib/projectFileActions";
import { circuitSchema, DEVICE_TYPES, isCircuitStale, MAIN_BOARD_ID, type ProjectCircuit, type ProjectFileState } from "@/lib/projectFile";
import { isolate, Ltr, SelectField, TextField, toNumber } from "./fields";
import { num, plain } from "./format";

/**
 * The circuit card (unit 7): loading and voltage-drop checks of one segment of a path, with every
 * computed value shown beside its formula, its substitution and its source. The learner chooses the
 * device, the cable, the installation method, the factors and the section; a new card starts with none
 * of them chosen. The voltage-drop criterion is checked on the path up to the end of the segment.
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
  device: ProjectCircuit["device"] | null;
  material: ProjectCircuit["material"] | null;
  insulation: 70 | 90 | null;
  method: string | null;
  ambientC: number | null;
  /** null: not chosen yet. "": a circuit installed alone. Otherwise an arrangement of the first schedule. */
  arrangement: string | null;
  circuits: number;
  spacing: number;
  soilResistivity: number | null;
  section: number | null;
  lengthM: string;
  powerFactor: string;
  dropBudgetPercent: string;
  /** "": no saved card for the segment before this one; the accumulated drop is typed. */
  upstreamId: string;
  upstreamPercent: string;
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
    soilResistivity: c.soilResistivity,
    section: c.section,
    lengthM: plain(c.lengthM),
    powerFactor: plain(c.powerFactor),
    dropBudgetPercent: plain(c.dropBudgetPercent),
    upstreamId: c.upstreamId ?? MANUAL,
    upstreamPercent: plain(c.upstreamPercent),
  };
}

const fromSaved = (c: ProjectCircuit): Form => fromChoices(c, { id: c.id, name: c.name, sourcePanel: c.sourcePanel, reason: c.reason, saved: true });

/** A new card: nothing about the cable or the device is chosen for the learner. */
const blankForm = (id: string): Form => ({
  id,
  name: "",
  sourcePanel: null,
  phases: 3,
  designCurrent: "",
  ratedCurrent: "",
  device: null,
  material: null,
  insulation: null,
  method: null,
  ambientC: null,
  arrangement: null,
  circuits: 2,
  spacing: 0,
  soilResistivity: null,
  section: null,
  lengthM: "",
  powerFactor: "",
  dropBudgetPercent: "",
  upstreamId: MANUAL,
  upstreamPercent: "0",
  reason: "",
  saved: false,
});

const exampleForm = (): Form => fromChoices(EXAMPLE_FEEDER_W7, { id: "W7", name: "הזנה ללוח ל-7, בית משאבות", sourcePanel: null, reason: "", saved: true });

function nextCircuitId(circuits: Record<string, ProjectCircuit>): string {
  for (let n = 1; n < 1000; n++) if (!circuits[`C-${n}`]) return `C-${n}`;
  return `C-${Date.now()}`;
}

type Tone = "ok" | "warn" | "fail" | "idle";
const TONE: Record<Tone, { box: string; badge: string; icon: string }> = {
  ok: { box: "ring-emerald-300 dark:ring-emerald-800", badge: "bg-emerald-700 text-white", icon: "✓" },
  warn: { box: "ring-amber-400 dark:ring-amber-700", badge: "bg-amber-300 text-slate-950", icon: "!" },
  fail: { box: "ring-rose-400 dark:ring-rose-700", badge: "bg-rose-700 text-white", icon: "✕" },
  idle: { box: "ring-slate-200 dark:ring-slate-800", badge: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100", icon: "…" },
};

const VERDICT: Record<DropVerdict, { word: string; tone: Tone }> = {
  ok: { word: "בתוך המפל שהקציתם", tone: "ok" },
  "over-budget": { word: "חורג מהמפל שהקציתם", tone: "warn" },
  "over-limit": { word: "המסלול מעל 3%", tone: "fail" },
};

const LOADING: Record<LoadingState, { word: string; tone: Tone }> = {
  ok: { word: "עומד", tone: "ok" },
  fail: { word: "לא עומד", tone: "fail" },
  incomplete: { word: "לא נבדק במלואו", tone: "warn" },
};

/** A percentage to 0.01; when that would look equal to the value it is compared with although it is not, to 0.001. */
const pct = (raw: number, against: number) => (roundTo(raw, 2) === roundTo(against, 2) && Math.abs(raw - against) > 1e-9 ? num(raw, 3) : num(raw, 2));

const positive = (n: number) => Number.isFinite(n) && n > 0;

export function CircuitCard({ initial, signedIn, loginHref }: { initial: ProjectFileState; signedIn: boolean; loginHref: string }) {
  const [file, setFile] = useState<ProjectFileState>(initial);
  const [mode, setMode] = useState<Mode>("mine");
  const [mine, setMine] = useState<Form>(() => {
    const first = Object.values(initial.data.circuits)[0];
    return first ? fromSaved(first) : blankForm(nextCircuitId(initial.data.circuits));
  });
  const [example, setExample] = useState<Form>(exampleForm);
  const [guess, setGuess] = useState("");
  // The learner calculates the drop themselves on their first two cards (see loadCard); a saved card opens calculated.
  const [revealedMine, setRevealedMine] = useState(Object.keys(initial.data.circuits).length > 0);
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();
  const reasonId = useId();

  const f = mode === "mine" ? mine : example;
  const setF = (patch: Partial<Form>) => {
    setStatus("");
    if (mode === "mine") setMine((p) => ({ ...p, ...patch }));
    else setExample((p) => ({ ...p, ...patch }));
  };
  const revealed = mode === "example" || revealedMine;

  const method = f.method ? ilMethod(f.method) : null;
  const sections = method && f.insulation && f.material ? ilRatings(f.insulation, method.table, f.material, f.phases).map(([s]) => s) : [];
  const arrangements = method ? IL_GROUPING_ARRANGEMENTS.filter((a) => a.kind === method.grouping) : [];
  const arrangement = arrangements.find((a) => a.id === f.arrangement);
  const temperatures = f.insulation ? ilTabulatedTemperatures(f.insulation) : [];
  const buried = method?.grouping === "buried-direct";

  const ib = toNumber(f.designCurrent);
  const inRated = toNumber(f.ratedCurrent);
  const length = toNumber(f.lengthM);
  const pf = toNumber(f.powerFactor);
  const budget = toNumber(f.dropBudgetPercent);
  const typedUpstream = f.upstreamPercent.trim() === "" ? 0 : toNumber(f.upstreamPercent);
  const grouping = f.arrangement === null || f.arrangement === MANUAL ? null : { arrangement: f.arrangement, circuits: f.circuits, spacing: f.spacing };

  // Stage 1: the cable alone. Needs every choice about the cable and its route, and no currents.
  const cableChosen = f.material !== null && f.insulation !== null && f.method !== null && f.ambientC !== null && f.arrangement !== null && f.section !== null && (!buried || f.soilResistivity !== null);
  const ampacity = cableChosen
    ? attempt(() => evaluateAmpacity({ phases: f.phases, material: f.material!, insulation: f.insulation!, method: f.method!, ambientC: f.ambientC!, grouping, soilResistivity: buried ? f.soilResistivity : null, section: f.section! }))
    : null;
  // Stage 2: loading. Adds the design current and the device.
  const loading =
    ampacity && ampacity.correctedRaw !== null && positive(ib) && positive(inRated) && f.device !== null
      ? evaluateLoading({ designCurrent: ib, ratedCurrent: inRated, device: f.device, insulation: f.insulation!, section: f.section! }, ampacity.correctedRaw)
      : null;
  // Stage 3: the segment's voltage drop, and the path up to its end.
  const dropInput = f.material !== null && f.insulation !== null && f.section !== null && positive(ib) && positive(length) && positive(pf) && pf <= 1 ? { phases: f.phases, designCurrent: ib, lengthM: length, section: f.section, material: f.material, powerFactor: pf, insulation: f.insulation } : null;
  const drop = dropInput ? attempt(() => evaluateDrop(dropInput)) : null;
  const upstream = f.upstreamId !== MANUAL ? upstreamDrop(file.data, { upstreamId: f.upstreamId, upstreamPercent: 0 }, f.id) : { raw: positive(typedUpstream) ? typedUpstream : 0, shown: positive(typedUpstream) ? typedUpstream : 0 };
  const path = drop && positive(budget) ? checkPath(drop.rawPercent, budget, upstream) : null;

  const savedCard = mode === "mine" ? file.data.circuits[f.id] : undefined;
  const stale = savedCard ? isCircuitStale(file.data, savedCard) : false;
  const panelNow = f.sourcePanel ? panelDemand(file.data, f.sourcePanel) : null;
  const sources = file.data.panels.flatMap((p) => {
    const d = panelDemand(file.data, p.id);
    return d ? [{ id: p.id, name: p.id === MAIN_BOARD_ID ? "ההזנה הראשית, כל המתקן" : p.name, ...d }] : [];
  });
  const savedCards = Object.values(file.data.circuits);
  const earlier = savedCards.filter((c) => c.id !== f.id);

  /** A change of method, insulation, material or phases can leave choices that the new tables do not hold; those are cleared, not replaced. */
  function setCable(patch: Pick<Partial<Form>, "method" | "insulation" | "material" | "phases">) {
    const next = { ...f, ...patch };
    const m = next.method ? ilMethod(next.method) : null;
    const out: Partial<Form> = { ...patch };
    if (next.ambientC !== null && (!next.insulation || !ilTabulatedTemperatures(next.insulation).includes(next.ambientC) || (m && method && m.medium !== method.medium))) out.ambientC = null;
    if (m && method && m.grouping !== method.grouping) out.arrangement = null;
    if (m && m.grouping !== "buried-direct") out.soilResistivity = null;
    if (next.section !== null && m && next.insulation && next.material) {
      const available = ilRatings(next.insulation, m.table, next.material, next.phases).map(([s]) => s);
      if (!available.includes(next.section)) out.section = null;
    }
    setF(out);
  }

  function pickSource(panelId: string) {
    if (panelId === MANUAL) return setF({ sourcePanel: null });
    const p = sources.find((x) => x.id === panelId);
    if (!p) return;
    setF({ sourcePanel: p.id, designCurrent: plain(p.current), powerFactor: plain(p.powerFactor), name: f.name.trim() ? f.name : p.id === MAIN_BOARD_ID ? "ההזנה הראשית" : `הזנה: ${p.name}` });
  }

  function loadCard(id: string) {
    const c = file.data.circuits[id];
    setTouched(false);
    setStatus("");
    setGuess("");
    setMine(c ? fromSaved(c) : blankForm(nextCircuitId(file.data.circuits)));
    setRevealedMine(c !== undefined || savedCards.length >= 2);
  }

  // What would be saved, and what is still missing or wrong in it.
  const choiceErrors: Partial<Record<keyof ProjectCircuit, string>> = {};
  const choose = "בחרו ערך";
  if (f.device === null) choiceErrors.device = choose;
  if (f.material === null) choiceErrors.material = choose;
  if (f.insulation === null) choiceErrors.insulation = choose;
  if (f.method === null) choiceErrors.method = choose;
  if (f.ambientC === null) choiceErrors.ambientC = choose;
  if (f.arrangement === null) choiceErrors.grouping = choose;
  if (f.section === null) choiceErrors.section = choose;
  if (buried && f.soilResistivity === null) choiceErrors.soilResistivity = choose;
  const allChosen = Object.keys(choiceErrors).length === 0;
  const draft = allChosen
    ? circuitSchema.omit({ loadsRevision: true, savedAt: true }).safeParse({
        id: f.id,
        name: f.name,
        sourcePanel: f.sourcePanel,
        phases: f.phases,
        designCurrent: ib,
        ratedCurrent: inRated,
        device: f.device,
        material: f.material,
        insulation: f.insulation,
        method: f.method,
        ambientC: f.ambientC,
        grouping,
        soilResistivity: buried ? f.soilResistivity : null,
        section: f.section,
        lengthM: length,
        powerFactor: pf,
        dropBudgetPercent: budget,
        upstreamId: f.upstreamId === MANUAL ? null : f.upstreamId,
        upstreamPercent: f.upstreamId === MANUAL ? typedUpstream : 0,
        reason: f.reason,
      })
    : null;
  const errors: Partial<Record<keyof ProjectCircuit, string>> = { ...choiceErrors };
  if (draft && !draft.success) {
    for (const issue of draft.error.issues) {
      const key = issue.path[0] as keyof ProjectCircuit | undefined;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }
  const err = (key: keyof ProjectCircuit) => (touched ? errors[key] : undefined);
  const complete = draft?.success === true && ampacity !== null && drop !== null && path !== null;

  function save() {
    setTouched(true);
    if (!draft?.success) {
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>("#circuit-card [aria-invalid]");
        first?.focus();
        first?.scrollIntoView({ block: "center" });
      });
      return setStatus(`לפני השמירה יש ${Object.keys(errors).length} שדות להשלים או לתקן. הם מסומנים.`);
    }
    if (!complete) return setStatus("אי אפשר לשמור כרטיס שהחישוב שלו לא הושלם.");
    if (!revealed) return setStatus("לפני השמירה חשבו את מפל המתח בעצמכם, בסעיף 3.");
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
    if (!complete || !ampacity || !drop || !path || !method) return;
    const o = loading?.overload;
    const lines = [
      `כרטיס מעגל ${f.id}: ${f.name}`,
      `זרם העבודה Ib = ${plain(ib)} A. מבטח: ${f.device ? DEVICE_LABELS[f.device] : ""}, In = ${plain(inRated)} A.`,
      `כבל: ${f.material === "copper" ? "נחושת" : "אלומיניום"}, בידוד ${f.insulation}°C, חתך ${plain(f.section!)} mm², שיטת התקנה ${method.code}: ${method.description}.`,
      `Iz = ${ampacity.tabulatedAmpacity ?? "–"} A (תוספת שנייה, טבלה ${ampacity.tableLabel}). מקדם טמפרטורה ${num(ampacity.temperatureFactor, 2)}, מקדם קיבוץ ${num(ampacity.groupingFactor, 2)}${ampacity.soilFactor !== 1 ? `, מקדם קרקע ${num(ampacity.soilFactor, 2)}` : ""}. I'z = ${ampacity.correctedAmpacity ?? "–"} A.`,
      o && loading ? `העמסה: Ib ≤ In ≤ I'z: ${plain(ib)} ≤ ${plain(inRated)} ≤ ${ampacity.correctedAmpacity} A. I2 = ${o.trippingCurrent === null ? "–" : plain(roundTo(o.trippingCurrent, 1))} A ≤ 1.45·I'z = ${num(o.trippingLimit, 1)} A. ${LOADING[loading.state].word}.` : "",
      `מפל מתח בקטע: אורך ${plain(length)} m, cos φ ${plain(pf)}, R = ${num(drop.resistancePerKm, 4)} Ω/km ב-${f.insulation}°C, X = 0.08 Ω/km. ΔU = ${num(drop.volts, 2)} V = ${num(drop.percent, 2)}%, מול ${plain(budget)}% שהוקצו לקטע.`,
      `המסלול עד סוף הקטע: ${num(upstream.shown, 2)}% + ${num(drop.percent, 2)}% = ${num(path.pathPercent, 2)}%, מול ${MAX_VOLTAGE_DROP_PERCENT}%.`,
      `נימוק: ${f.reason.trim()}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setStatus("הכרטיס הועתק. הדביקו אותו בספר הפרויקט.");
    } catch {
      setStatus("ההעתקה לא הצליחה בדפדפן הזה. אפשר להשתמש בגרסה להדפסה שבתיק הפרויקט.");
    }
  }

  const guessValue = toNumber(guess);
  const guessOk = drop ? Math.abs(guessValue - drop.percent) <= 0.05 : false;
  const diagnosis = drop && dropInput && !guessOk && Number.isFinite(guessValue) ? diagnoseDropGuess(guessValue, dropInput, drop) : null;
  const k = f.phases === 3 ? "√3" : "2";
  const kNum = f.phases === 3 ? "1.732" : "2";
  const volts = f.phases === 3 ? 400 : 230;
  const sinPhi = positive(pf) && pf <= 1 ? Math.sqrt(1 - pf ** 2) : Number.NaN;
  const dropShown = revealed && drop !== null && path !== null;

  return (
    <section id="circuit-card" className="lesson-widget my-8 scroll-mt-20 space-y-4" aria-label="כרטיס מעגל">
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
          ארגז חול: ההזנה לבית המשאבות במפעל הדוגמה, עם החתך שנבחר לפי העמסה בלבד. שנו את החתך וראו מה קורה. שום דבר כאן לא נשמר ולא נכנס לספר שלכם.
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
                <>
                  <p className="mt-1">
                    הזרם לפי הטבלה עכשיו <Ltr className="font-bold">{plain(panelNow.current)} A</Ltr>, ובכרטיס <Ltr className="font-bold">{f.designCurrent} A</Ltr>.
                  </p>
                  <button type="button" onClick={() => setF({ designCurrent: plain(panelNow.current), powerFactor: plain(panelNow.powerFactor) })} className={buttonClass("secondary", "mt-2 min-h-11")}>
                    עדכון הזרם מהטבלה
                  </button>
                </>
              ) : (
                <p className="mt-1">עברו על הנתונים, ושמרו שוב כדי לאשר שהכרטיס עדכני.</p>
              )}
            </div>
          )}
        </>
      )}

      <Card className="space-y-3">
        <Heading n={1}>זרם העבודה והמבטח</Heading>
        {mode === "mine" && sources.length > 0 && (
          <SelectField
            label="מאיפה זרם העבודה"
            value={f.sourcePanel ?? MANUAL}
            options={[...sources.map((p) => ({ value: p.id, label: `${p.name}: ${isolate(`${plain(p.current)} A`)}` })), { value: MANUAL, label: "מעגל אחר (מקלידים את הזרם)" }]}
            onChange={pickSource}
            hint="הזנה ללוח: הזרם וגורם ההספק נלקחים מטבלת העומסים, כולל לוחות המשנה שלו."
          />
        )}
        <TextField label="שם המעגל" value={f.name} onChange={(v) => setF({ name: v })} numeric={false} error={err("name")} disabled={mode === "example"} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={<>זרם העבודה <Ltr>Ib</Ltr>, <Ltr>A</Ltr></>}
            value={f.designCurrent}
            onChange={(v) => setF({ designCurrent: v })}
            error={err("designCurrent")}
            readOnly={f.sourcePanel !== null}
            hint={f.sourcePanel !== null ? "מטבלת העומסים" : "הזרם הממושך המרבי שבעבורו מתוכנן המעגל"}
          />
          <SelectField label="מופעים" value={f.phases} options={[{ value: 3, label: "תלת־מופעי" }, { value: 1, label: "חד־מופעי" }]} onChange={(v) => setCable({ phases: v })} />
          <SelectField label="סוג המבטח" value={f.device} options={DEVICE_TYPES.map((d) => ({ value: d, label: DEVICE_LABELS[d] }))} onChange={(v) => setF({ device: v })} error={err("device")} className="col-span-2" />
          <TextField label={<>הזרם הנקוב או הכיוונון <Ltr>In</Ltr>, <Ltr>A</Ltr></>} value={f.ratedCurrent} onChange={(v) => setF({ ratedCurrent: v })} error={err("ratedCurrent")} className="col-span-2" />
        </div>
      </Card>

      <Card className="space-y-3">
        <Heading n={2}>הכבל</Heading>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="חומר המוליך" value={f.material} options={[{ value: "copper", label: "נחושת" }, { value: "aluminium", label: "אלומיניום" }]} onChange={(v) => setCable({ material: v })} error={err("material")} />
          <SelectField label="בידוד" value={f.insulation} options={[{ value: 90, label: "90°C, כמו XLPE" }, { value: 70, label: "70°C, כמו PVC" }]} onChange={(v) => setCable({ insulation: v })} error={err("insulation")} />
          <SelectField
            label="שיטת ההתקנה"
            value={f.method}
            options={IL_INSTALLATION_METHODS.map((m) => ({ value: m.id, label: `${m.code} · ${m.description}` }))}
            onChange={(v) => setCable({ method: v })}
            error={err("method")}
            hint="לפי התוספת השלישית לתקנות העמסה והגנה. כבל שעובר בכמה קטעים בתנאים שונים: ממלאים את הקטע שבו הזרם המתמיד המרבי המתוקן הוא הנמוך ביותר, לפי תקנה 6(ד)."
            className="col-span-2"
          />
          <SelectField
            label={method?.medium === "ground" ? "טמפרטורת האדמה" : "טמפרטורת האוויר"}
            value={f.ambientC}
            options={temperatures.map((t) => ({ value: t, label: `${t}°C` }))}
            onChange={(v) => setF({ ambientC: v })}
            disabled={!method || !f.insulation}
            error={err("ambientC")}
            hint={method ? `הטבלאות חושבו ל-${ilReferenceTemperature(method.medium)}°C.` : "אחרי שבוחרים בידוד ושיטת התקנה."}
          />
          <SelectField
            label={<>החתך, <Ltr>mm²</Ltr></>}
            value={f.section}
            options={sections.map((s) => ({ value: s, label: plain(s) }))}
            onChange={(v) => setF({ section: v })}
            disabled={sections.length === 0}
            error={err("section")}
            hint={sections.length === 0 ? "אחרי שבוחרים חומר, בידוד ושיטת התקנה." : undefined}
          />
          <SelectField
            label="קיבוץ עם מעגלים אחרים"
            value={f.arrangement}
            options={[{ value: MANUAL, label: "מעגל יחיד, בלי קיבוץ" }, ...arrangements.map((a) => ({ value: a.id, label: a.label }))]}
            onChange={(v) => {
              const a = arrangements.find((x) => x.id === v);
              setF({ arrangement: v, circuits: a ? a.rows.find(([n, factors]) => n >= 2 || factors[0]! < 1)![0] : 2, spacing: 0 });
            }}
            disabled={!method}
            error={err("grouping")}
            hint="בחרו את השורה שמתארת איך הכבלים מונחים בפועל. גם כבל יחיד בצמוד לתקרה מקבל מקדם."
            className="col-span-2"
          />
          {arrangement && (
            <>
              <SelectField label="מספר המעגלים בקבוצה" value={f.circuits} options={arrangement.rows.filter(([n, factors]) => n >= 2 || factors[0]! < 1).map(([n]) => ({ value: n, label: String(n) }))} onChange={(v) => setF({ circuits: v })} />
              {arrangement.spacings.length > 1 && <SelectField label="המרווח ביניהם" value={f.spacing} options={arrangement.spacings.map((s, i) => ({ value: i, label: s }))} onChange={(v) => setF({ spacing: v })} />}
            </>
          )}
          {buried && (
            <SelectField
              label={<>התנגדות תרמית סגולית של האדמה, <Ltr>K·m/W</Ltr></>}
              value={f.soilResistivity}
              options={IL_SOIL_RESISTIVITY_FACTORS.map(([v]) => ({ value: v, label: plain(v) }))}
              onChange={(v) => setF({ soilResistivity: v })}
              error={err("soilResistivity")}
              className="col-span-2"
            />
          )}
        </div>

        {ampacity ? (
          <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <dl className="space-y-1.5">
              <Row
                label={<>זרם מתמיד מרבי <Ltr>Iz</Ltr></>}
                source={`תוספת שנייה, טבלה ${ampacity.tableLabel}`}
                value={ampacity.tabulatedAmpacity === null ? "אין ערך" : `${ampacity.tabulatedAmpacity} A`}
              />
              <Row label={`מקדם טמפרטורה, ${f.ambientC}°C`} source={`תוספת ראשונה, טבלה ${ampacity.temperatureTable}`} value={num(ampacity.temperatureFactor, 2)} />
              <Row label="מקדם קיבוץ" source={arrangement ? arrangement.label.replace(/^.*\((.*)\)$/, "תוספת ראשונה, $1") : "מעגל יחיד"} value={num(ampacity.groupingFactor, 2)} />
              {buried && <Row label="מקדם התנגדות האדמה" source="תוספת ראשונה, טבלה 3" value={num(ampacity.soilFactor, 2)} />}
              <div className="flex items-baseline justify-between gap-3 border-t border-slate-300 pt-1.5 font-bold dark:border-slate-600">
                <dt>
                  זרם מתמיד מרבי מתוקן <Ltr>I&apos;z</Ltr>
                </dt>
                <dd>
                  <Ltr className="font-mono">{ampacity.correctedAmpacity === null ? "–" : `${plain(ampacity.correctedAmpacity)} A`}</Ltr>
                </dd>
              </div>
            </dl>
            {ampacity.tabulatedAmpacity !== null ? (
              <p dir="ltr" className="text-start font-mono text-xs text-slate-600 dark:text-slate-400">
                I&apos;z = Iz · c = {ampacity.tabulatedAmpacity} · {num(ampacity.temperatureFactor, 2)} · {num(ampacity.groupingFactor, 2)}
                {ampacity.soilFactor !== 1 ? ` · ${num(ampacity.soilFactor, 2)}` : ""}
              </p>
            ) : (
              <p className="text-xs">
                {f.material === "aluminium" && ampacity.tableLabel === "90.5"
                  ? "ערכי האלומיניום שפורסמו בטבלה 90.5 נראים שגויים, ולכן הכרטיס אינו מחשב לפיהם."
                  : "בטבלה אין ערך לחתך ולחומר שבחרתם בשיטת ההתקנה הזאת."}
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-400">
            {cableChosen ? "הבחירה הזאת מחוץ לטבלאות התקנות. בחרו טמפרטורה או מספר מעגלים שהטבלה מכילה." : "בחרו חומר, בידוד, שיטת התקנה, טמפרטורה, קיבוץ וחתך. הזרם המתמיד המרבי יוצג כאן, עם המקור של כל ערך."}
          </p>
        )}
      </Card>

      <Card className="space-y-3">
        <Heading n={3}>מפל מתח</Heading>
        <div className="grid grid-cols-2 gap-3">
          <TextField label={<>אורך הקו, <Ltr>m</Ltr></>} value={f.lengthM} onChange={(v) => setF({ lengthM: v })} error={err("lengthM")} hint="בכיוון אחד" />
          <TextField label={<Ltr>cos φ</Ltr>} value={f.powerFactor} onChange={(v) => setF({ powerFactor: v })} error={err("powerFactor")} readOnly={f.sourcePanel !== null} hint={f.sourcePanel !== null ? "מטבלת העומסים" : undefined} />
          <TextField
            label={<>המפל שאתם מקצים לקטע הזה, <Ltr>%</Ltr></>}
            value={f.dropBudgetPercent}
            onChange={(v) => setF({ dropBudgetPercent: v })}
            error={err("dropBudgetPercent")}
            hint="החלטת תכנון שלכם. הקריטריון של 3% נבדק על המסלול כולו."
            className="col-span-2"
          />
          {mode === "mine" && (
            <SelectField
              label="הקטע שלפניו במסלול"
              value={f.upstreamId}
              options={[{ value: MANUAL, label: "אין לו כרטיס שמור" }, ...earlier.map((c) => ({ value: c.id, label: `${c.id} · ${c.name}` }))]}
              onChange={(v) => setF({ upstreamId: v })}
              hint="המסלול מתחיל בנקודה שממנה סופרים את מפל המתח, ונגמר בנקודת הצריכה."
              className="col-span-2"
            />
          )}
          {f.upstreamId === MANUAL ? (
            <TextField
              label={<>המפל שנצבר לפני הקטע הזה, <Ltr>%</Ltr></>}
              value={f.upstreamPercent}
              onChange={(v) => setF({ upstreamPercent: v })}
              error={err("upstreamPercent")}
              hint="0 אם הקטע מתחיל בנקודה שממנה סופרים."
              className="col-span-2"
            />
          ) : (
            <p className="col-span-2 text-sm">
              המפל שנצבר עד תחילת הקטע, לפי הכרטיסים השמורים: <Ltr className="font-bold">{num(upstream.shown, 2)}%</Ltr>
            </p>
          )}
        </div>

        {!revealed ? (
          <div className="space-y-2 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-900">
            <p className="text-sm font-semibold">לפני שהחישוב מוצג, חשבו בעצמכם: מה מפל המתח בקטע הזה, באחוזים?</p>
            <div className="flex items-end gap-2">
              <TextField label={<>מפל המתח שחישבתם, <Ltr>%</Ltr></>} value={guess} onChange={setGuess} onEnter={() => drop && Number.isFinite(guessValue) && setRevealedMine(true)} className="flex-1" />
              <button type="button" disabled={!drop || !Number.isFinite(guessValue)} onClick={() => setRevealedMine(true)} className={buttonClass("secondary", "min-h-11")}>
                בדיקה
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">{drop ? "השמירה נפתחת אחרי הבדיקה. אין על זה ציון." : "קודם ממלאים זרם עבודה, חומר, בידוד, חתך, אורך ו-cos φ."}</p>
          </div>
        ) : (
          drop && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              {mode === "mine" && guess !== "" && (
                <p className={cn("text-sm font-bold", guessOk ? "text-emerald-800 dark:text-emerald-200" : "text-amber-900 dark:text-amber-200")}>
                  {guessOk ? "נכון, זה גם מה שהחישוב כאן נותן." : `חישבתם ${plain(guessValue)}%. ${diagnosis ?? "השוו את החישוב שלכם להצבה שלמטה, שורה אחרי שורה."}`}
                </p>
              )}
              <div dir="ltr" className="space-y-1 text-start font-mono text-sm leading-relaxed">
                <p>ΔU = {k} · I · L · (R·cos φ + X·sin φ)</p>
                <p className="text-slate-600 dark:text-slate-400">
                  R = {num(drop.resistancePerKm, 4)} Ω/km ({f.material === "copper" ? "Cu" : "Al"}, {f.insulation}°C) · X = 0.08 Ω/km
                </p>
                <p>
                  ΔU = {kNum} · {plain(ib)} · {plain(length / 1000)} · ({num(drop.resistancePerKm, 4)}·{plain(pf)} + 0.08·{num(sinPhi, 3)})
                </p>
                <p className="font-bold">ΔU = {num(drop.volts, 2)} V</p>
                <p className="font-bold">
                  ΔU% = {num(drop.volts3, 3)} / {volts} · 100 = {num(drop.percent, 2)}%
                </p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                ההתנגדות מחושבת בטמפרטורה המרבית של הבידוד, וההיגב נלקח בחשבון. זו שיטת החישוב של הקורס; כתבו אותה בספר. כשיש לכם נתוני יצרן להתנגדות ולהיגב של הכבל, חשבו לפיהם וכתבו גם את זה.
              </p>
            </div>
          )
        )}
      </Card>

      <Card className="space-y-3">
        <Heading n={4}>הבדיקות</Heading>

        <Check title="העמסה" tone={loading ? LOADING[loading.state].tone : "idle"} word={loading ? LOADING[loading.state].word : "חסר נתון"}>
          {loading && ampacity ? (
            <>
              <Line ok={loading.overload.designWithinRated && loading.overload.ratedWithinAmpacity}>
                Ib ≤ In ≤ I&apos;z : {plain(ib)} A {loading.overload.designWithinRated ? "≤" : ">"} {plain(inRated)} A {loading.overload.ratedWithinAmpacity ? "≤" : ">"} {plain(ampacity.correctedAmpacity!)} A
              </Line>
              {loading.overload.trippingCurrent !== null ? (
                <Line ok={loading.overload.trippingWithinLimit}>
                  I2 ≤ 1.45·I&apos;z : {num(loading.trippingFactor!, 2)}·{plain(inRated)} = {plain(roundTo(loading.overload.trippingCurrent, 1))} A {loading.overload.trippingWithinLimit ? "≤" : ">"} {num(loading.overload.trippingLimit, 1)} A
                </Line>
              ) : (
                <p className="text-sm">
                  בטבלה שבתקנה 6(א) אין ערך של <Ltr>I2</Ltr> לנתיך בזרם הזה. התנאי הראשון מתקיים, והתנאי השני לא נבדק.
                </p>
              )}
              {loading.smallSectionLimit !== null && (
                <Line ok={inRated <= loading.smallSectionLimit}>
                  6(ו) : In ≤ {loading.smallSectionLimit} A : {plain(inRated)} A {inRated <= loading.smallSectionLimit ? "≤" : ">"} {loading.smallSectionLimit} A
                </Line>
              )}
              {!loading.overload.designWithinRated && <p className="text-sm">זרם העבודה גדול מהזרם הנקוב של המבטח, ולכן המבטח עלול לפעול גם בעבודה רגילה.</p>}
              {!loading.overload.ratedWithinAmpacity && <p className="text-sm">המבטח גדול מהזרם שהכבל רשאי לשאת, ולכן לא יגן עליו מפני העמסת יתר.</p>}
              {loading.overload.trippingCurrent !== null && !loading.overload.trippingWithinLimit && <p className="text-sm">זרם הבדיקה הגבוה של המבטח גדול מפי 1.45 מהזרם המתמיד המרבי המתוקן של הכבל.</p>}
              {loading.smallSectionLimit !== null && inRated > loading.smallSectionLimit && (
                <p className="text-sm">
                  לחתך <Ltr>{plain(f.section!)} mm²</Ltr> בבידוד <Ltr>70°C</Ltr> תקנה 6(ו) מגבילה את המבטח ל-<Ltr>{loading.smallSectionLimit} A</Ltr>.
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
            <p className="text-sm">{ampacity && ampacity.correctedRaw === null ? "בטבלה אין ערך לכבל שבחרתם, ולכן אין מה לבדוק." : "ממלאים זרם עבודה ומבטח בסעיף 1, ובוחרים את הכבל בסעיף 2."}</p>
          )}
        </Check>

        <Check title="מפל מתח" tone={dropShown ? VERDICT[path.verdict].tone : "idle"} word={dropShown ? VERDICT[path.verdict].word : "חסר נתון"}>
          {dropShown ? (
            <>
              <Line ok={path.withinBudget} soft>
                ΔU ≤ {plain(budget)}% : {pct(drop.rawPercent, budget)}% {path.withinBudget ? "≤" : ">"} {plain(budget)}%
              </Line>
              <Line ok={path.withinLimit}>
                Σ ≤ {MAX_VOLTAGE_DROP_PERCENT}% : {upstream.shown > 0 ? `${num(upstream.shown, 2)}% + ${num(drop.percent, 2)}% = ` : ""}
                {pct(upstream.shown > 0 ? path.pathPercent : path.pathRaw, MAX_VOLTAGE_DROP_PERCENT)}% {path.withinLimit ? "≤" : ">"} {MAX_VOLTAGE_DROP_PERCENT}%
              </Line>
              {path.verdict === "ok" && (
                <p className="text-sm">
                  הקטע בתוך המפל שהקציתם, והמסלול עד סופו בתוך 3%. לקטעים שאחריו נשארים <Ltr className="font-bold">{num(path.remainingPercent, 2)}%</Ltr>. המסלול כולו נבדק רק כשמחברים את כל הקטעים, עד נקודת הצריכה.
                </p>
              )}
              {path.verdict === "over-budget" && (
                <p className="text-sm">
                  המסלול עד סוף הקטע בתוך 3%, אבל הקטע חורג מהמפל שהקציתם לו. לקטעים שאחריו נשארים <Ltr className="font-bold">{num(path.remainingPercent, 2)}%</Ltr>. אפשר להגדיל את החתך, או לשנות את החלוקה ולנמק.
                </p>
              )}
              {path.verdict === "over-limit" && <p className="text-sm">המסלול עד סוף הקטע הזה כבר מעל 3%, עוד לפני הקטעים שאחריו. מגדילים חתך, כאן או בקטע שלפניו.</p>}
              <p className="text-xs text-slate-600 dark:text-slate-400">
                3% הוא הקריטריון שבתקנה 2(ה) של תקנות המעגלים הסופיים; השיעור מסביר על אילו מתקנים היא חלה. להשוואה, הנוסחה המקוצרת (מוליכות סגולית של 56, בלי היגב) נותנת לקטע <Ltr className="font-bold">{num(drop.shortPercent, 2)}%</Ltr>. היא מקלה, ולכן בקורס לא בודקים לפיה.
              </p>
            </>
          ) : (
            <p className="text-sm">{drop && path && !revealed ? "קודם מחשבים לבד את מפל המתח, בסעיף 3." : "ממלאים את נתוני הכבל בסעיף 2 ואת נתוני מפל המתח בסעיף 3."}</p>
          )}
        </Check>

        <p className="text-sm text-slate-600 dark:text-slate-400">עוד לא נבדקו: קצר בקצה הקו (שיעור 7.4) ולולאת התקלה (שיעור 7.5). עד אז הכרטיס אינו גמור.</p>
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
              rows={4}
              value={f.reason}
              onChange={(e) => setF({ reason: e.target.value })}
              placeholder="הבדיקה שקבעה את החתך היא… בהעמסה: … אמפר מול … אמפר. מפל המתח: …% מתוך …% שהקציתי. חתך קטן יותר נפסל כי…"
              aria-invalid={err("reason") ? true : undefined}
              aria-describedby={err("reason") ? `${reasonId}-e` : undefined}
              className={cn(
                "w-full rounded-xl px-3 py-2 text-base outline-hidden placeholder:text-slate-500 focus:ring-2 focus:ring-brand-600 dark:placeholder:text-slate-400 dark:focus:ring-brand-300",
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
            <button type="button" disabled={!complete || !revealed} onClick={copyCard} className={buttonClass("secondary", "min-h-12")}>
              העתקת הכרטיס לספר
            </button>
          </div>
        </Card>
      )}

      <p role="status" aria-atomic="true" className="min-h-5 text-sm font-semibold text-slate-700 dark:text-slate-300">
        {status}
      </p>

      {/* The verdicts stay in sight while the learner changes the cable, two screens above the checks. */}
      {(loading || dropShown) && (
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 rounded-xl bg-white p-2 shadow-lg ring-1 ring-slate-300 md:bottom-4 dark:bg-slate-900 dark:ring-slate-700">
          <p aria-live="polite" className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {loading && <Chip tone={LOADING[loading.state].tone}>העמסה: {LOADING[loading.state].word}</Chip>}
            {dropShown && (
              <Chip tone={VERDICT[path.verdict].tone}>
                מפל <Ltr>{num(drop.percent, 2)}%</Ltr>: {VERDICT[path.verdict].word}
              </Chip>
            )}
          </p>
        </div>
      )}
    </section>
  );
}

function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-transparent px-2.5 py-1", TONE[tone].badge)}>
      <span aria-hidden>{TONE[tone].icon}</span>
      <span>{children}</span>
    </span>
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
    <div className={cn("space-y-1.5 rounded-xl border border-transparent p-3 ring-1", t.box)}>
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-bold">{title}</h4>
        <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border border-transparent whitespace-nowrap px-2.5 py-0.5 text-xs font-bold", t.badge)}>
          <span aria-hidden>{t.icon}</span>
          {word}
        </span>
      </div>
      {children}
    </div>
  );
}

/** `soft`: a rule the learner set for themselves; breaking it is a warning, not a failure. */
function Line({ ok, soft, children }: { ok: boolean; soft?: boolean; children: React.ReactNode }) {
  return (
    <p className="flex items-baseline gap-2 text-sm">
      <span aria-hidden className={cn("font-bold", ok ? "text-emerald-700 dark:text-emerald-300" : soft ? "text-amber-800 dark:text-amber-300" : "text-rose-700 dark:text-rose-300")}>
        {ok ? "✓" : soft ? "!" : "✕"}
      </span>
      <span className="sr-only">{ok ? "מתקיים:" : "לא מתקיים:"}</span>
      <bdi dir="ltr" className="min-w-0 font-mono tabular-nums">
        {children}
      </bdi>
    </p>
  );
}
