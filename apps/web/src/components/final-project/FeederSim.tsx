"use client";

import { useId, useState } from "react";
import { roundTo, voltageDropByConvention } from "@electricademy/calc";
import { cn } from "@electricademy/ui";
import { Ltr } from "./fields";
import { Mixed } from "./Mixed";
import { num } from "./format";

/**
 * A one-line simulation for the voltage-drop lesson: the feeder to the pump house of the example
 * facility, with the length and the section under the learner's hand. It runs the same calculation
 * as the circuit card. It is a lesson widget, not Flow Engine.
 */

const SECTIONS = [25, 35, 50, 70] as const;
const stepClass = "grid size-11 shrink-0 place-items-center rounded-xl bg-white text-xl font-bold ring-1 ring-slate-300 disabled:opacity-40 dark:bg-slate-950 dark:ring-slate-700";
const CURRENT = 57;
const POWER_FACTOR = 0.85;
const BUDGET = 2;
const VOLTAGE = 400;

const LIMIT = 3;

const TONE = {
  ok: { word: "בתוך המפל שהוקצה", icon: "✓", wire: "stroke-emerald-600", badge: "bg-emerald-700 text-white" },
  "over-budget": { word: "חורג מהמפל שהוקצה", icon: "!", wire: "stroke-amber-500", badge: "bg-amber-300 text-slate-950" },
  "over-limit": { word: "ההזנה לבדה מעל 3%", icon: "✕", wire: "stroke-rose-600", badge: "bg-rose-700 text-white" },
} as const;

export function FeederSim({ task, answer, tolerance = 2, explanation }: { task: string; answer: number; tolerance?: number; explanation: string }) {
  const [length, setLength] = useState(180);
  const [section, setSection] = useState<(typeof SECTIONS)[number]>(35);
  const [reply, setReply] = useState("");
  const [checked, setChecked] = useState(false);
  const sliderId = useId();
  const replyId = useId();

  const drop = voltageDropByConvention({ phases: 3, voltage: VOLTAGE, current: CURRENT, length, section, powerFactor: POWER_FACTOR, insulation: 90 });
  // The verdict compares the unrounded value; a value that rounds to exactly the allotment is shown with one more digit.
  const tone = TONE[drop.percent > LIMIT ? "over-limit" : drop.percent > BUDGET ? "over-budget" : "ok"];
  const tie = roundTo(drop.percent, 2) === BUDGET && drop.percent !== BUDGET;
  const shown = num(drop.percent, tie ? 3 : 2);
  const replied = Number(reply.replace(",", "."));
  const right = Number.isFinite(replied) && Math.abs(replied - answer) <= tolerance;

  return (
    <section className="lesson-widget my-8 rounded-2xl bg-white p-5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <p className="mb-1 text-xs font-semibold text-brand-700 dark:text-brand-300">משימה בסימולציה · רשות</p>
      <p className="mb-4 font-semibold">
        <Mixed text={task} />
      </p>

      <svg viewBox="0 0 320 96" role="img" aria-label={`קו הזנה באורך ${length} מטר ובחתך ${section} ממ״ר. המתח בקצה ${num(VOLTAGE - drop.volts, 1)} וולט.`} className="h-auto w-full [direction:ltr]">
        <rect x="6" y="26" width="58" height="44" rx="6" className="fill-slate-900 dark:fill-slate-700" />
        <text x="35" y="45" textAnchor="middle" className="fill-white text-[9px] font-bold">לוח ראשי</text>
        <text x="35" y="60" textAnchor="middle" className="fill-spark-300 font-mono text-[10px] font-bold">400 V</text>
        <line x1="64" y1="48" x2="256" y2="48" strokeWidth={3 + SECTIONS.indexOf(section) * 1.5} strokeLinecap="round" className={tone.wire} />
        <text x="160" y="36" textAnchor="middle" className="fill-slate-700 font-mono text-[10px] font-bold dark:fill-slate-200">
          {length} m · {section} mm²
        </text>
        <text x="160" y="68" textAnchor="middle" className="fill-slate-700 font-mono text-[10px] dark:fill-slate-200">
          57 A · ΔU {shown}%
        </text>
        <rect x="256" y="26" width="58" height="44" rx="6" className="fill-slate-900 dark:fill-slate-700" />
        <text x="285" y="45" textAnchor="middle" className="fill-white text-[9px] font-bold">ל-7</text>
        <text x="285" y="60" textAnchor="middle" className="fill-spark-300 font-mono text-[10px] font-bold">{num(VOLTAGE - drop.volts, 1)} V</text>
      </svg>

      <p className="my-3 flex flex-wrap items-center gap-2 text-sm">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", tone.badge)} role="status">
          <span aria-hidden>{tone.icon}</span>
          {tone.word}
        </span>
        <span>
          מפל המתח בהזנה <Ltr className="font-bold">{shown}%</Ltr>, מול <Ltr>{BUDGET}%</Ltr> שהוקצו להזנות ו-<Ltr>3%</Ltr> למסלול כולו.
        </span>
      </p>

      <label htmlFor={sliderId} className="flex items-baseline justify-between text-sm font-semibold">
        <span>אורך הקו</span>
        <Ltr className="font-mono">{length} m</Ltr>
      </label>
      <div className="mt-1 flex items-center gap-2 [direction:ltr]">
        <button type="button" aria-label="מטר אחד פחות" disabled={length <= 20} onClick={() => setLength((l) => Math.max(20, l - 1))} className={stepClass}>
          −
        </button>
        <input id={sliderId} type="range" min={20} max={250} step={1} value={length} aria-valuetext={`${length} מטר`} onChange={(e) => setLength(Number(e.target.value))} className="h-11 min-w-0 flex-1 accent-brand-700" />
        <button type="button" aria-label="מטר אחד יותר" disabled={length >= 250} onClick={() => setLength((l) => Math.min(250, l + 1))} className={stepClass}>
          +
        </button>
      </div>

      <div role="group" aria-label="חתך הכבל" className="mt-2 grid grid-cols-4 gap-2">
        {SECTIONS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={section === s}
            onClick={() => setSection(s)}
            className={cn("min-h-11 rounded-xl font-mono text-sm font-bold ring-1", section === s ? "bg-slate-900 text-white ring-slate-900 dark:bg-slate-100 dark:text-slate-900" : "bg-white text-slate-800 ring-slate-300 dark:bg-slate-950 dark:text-slate-200 dark:ring-slate-700")}
          >
            <bdi dir="ltr">{s} mm²</bdi>
          </button>
        ))}
      </div>

      <form
        className="mt-5 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700"
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
        }}
      >
        <div className="min-w-0 flex-1">
          <label htmlFor={replyId} className="mb-1 block text-sm font-semibold">
            התשובה שלכם, במטרים
          </label>
          <input
            id={replyId}
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={reply}
            onChange={(e) => {
              setReply(e.target.value);
              setChecked(false);
            }}
            className="min-h-11 w-full rounded-xl bg-white px-3 font-mono text-base ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark"
          />
        </div>
        <button type="submit" disabled={reply.trim() === ""} className="min-h-11 rounded-xl bg-slate-900 px-5 font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">
          בדיקה
        </button>
        <p role="status" className="w-full text-sm">
          {checked && (
            <>
              <strong>{right ? "נכון." : "לא בדיוק."}</strong> <Mixed text={right ? explanation : "בחרו 35 mm², וקצרו את הקו מטר אחרי מטר עד שהתווית מתחלפת."} />
            </>
          )}
        </p>
      </form>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
        הסימולציה מחשבת באותה שיטה כמו כרטיס המעגל: התנגדות ב-<Ltr>90°C</Ltr> והיגב של <Ltr>0.08 Ω/km</Ltr>.
      </p>
    </section>
  );
}
