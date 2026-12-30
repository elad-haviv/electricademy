"use client";

import { useState } from "react";
import { cn } from "@electricademy/ui";
import { SCENARIOS, SYSTEMS, type SystemKey } from "./regime";

const button = "min-h-11 rounded-xl px-4 py-2 text-start ring-1 transition disabled:opacity-60";
const idle = "bg-white ring-slate-300 hover:bg-slate-50 dark:bg-slate-900 dark:ring-slate-700 dark:hover:bg-slate-800";
const chosen = "bg-brand-50 ring-2 ring-brand-600 dark:bg-brand-950/50";
const primary = "mt-4 min-h-11 rounded-xl bg-brand-700 px-5 py-2 font-semibold text-white hover:bg-brand-800";

/**
 * The integrated fire test of the companion building: choose a trigger, predict which systems act,
 * compare with the regime, then look at what the field team reports and find the one deviation.
 */
export function IntegrationSim() {
  const [at, setAt] = useState(0);
  const [guess, setGuess] = useState<SystemKey[]>([]);
  const [stage, setStage] = useState<"predict" | "observe">("predict");
  const [reported, setReported] = useState<SystemKey | null>(null);
  const s = SCENARIOS[at]!;
  const hits = SYSTEMS.filter(({ key }) => guess.includes(key) === s.acts.includes(key)).length;
  const right = reported === s.odd.system;

  function choose(i: number) {
    setAt(i);
    setGuess([]);
    setStage("predict");
    setReported(null);
  }

  return (
    <section aria-label="סימולטור: בדיקת אינטגרציה" className="lesson-widget my-8 rounded-2xl bg-white p-5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <p className="mb-1 text-xs font-semibold text-brand-700 dark:text-brand-300">מתרגלים: בדיקת אינטגרציה בבניין הליווי</p>
      <p className="mb-3 font-semibold">בוחרים אירוע, מסמנים מה צפוי לפעול, ואז מוצאים את החריגה.</p>
      <div role="group" aria-label="האירוע" className="grid gap-2 sm:grid-cols-2">
        {SCENARIOS.map((x, i) => (
          <button key={x.row} type="button" aria-pressed={i === at} onClick={() => choose(i)} className={cn(button, i === at ? chosen : idle)}>
            {x.name}
          </button>
        ))}
      </div>

      {stage === "predict" ? (
        <>
          <p className="mt-5 mb-2 font-semibold">אילו מערכות צפויות לפעול?</p>
          <div role="group" aria-label="מערכות שצפויות לפעול" className="grid gap-2 sm:grid-cols-2">
            {SYSTEMS.map(({ key, name }) => {
              const on = guess.includes(key);
              return (
                <button key={key} type="button" aria-pressed={on} onClick={() => setGuess(on ? guess.filter((k) => k !== key) : [...guess, key])} className={cn(button, on ? chosen : idle)}>
                  <span aria-hidden="true">{on ? "☑" : "☐"}</span> {name}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => setStage("observe")} className={primary}>
            להפעיל את האירוע
          </button>
        </>
      ) : (
        <>
          <p role="status" className="mt-5 mb-2">
            <strong>
              התחזית שלכם תואמת את המשטר ב-<bdi>{hits}</bdi> מתוך <bdi>{SYSTEMS.length}</bdi> מערכות.
            </strong>{" "}
            {s.note}
          </p>
          <p className="mb-2 font-semibold">אלה הדיווחים מהשטח. איזו מערכת לא פעלה לפי המשטר?</p>
          <ul className="!m-0 grid !list-none gap-2 !p-0">
            {SYSTEMS.map(({ key, name }) => {
              const due = s.acts.includes(key);
              const seen = key === s.odd.system ? s.odd.seen : due ? "פעלה" : "אין שינוי";
              const picked = reported === key;
              const missed = guess.includes(key) !== due;
              return (
                <li key={key} className="!m-0">
                  <button type="button" aria-pressed={picked} onClick={() => setReported(key)} className={cn(button, "w-full", picked ? (right ? "bg-emerald-50 ring-2 ring-emerald-600 dark:bg-emerald-950/50" : "bg-rose-50 ring-2 ring-rose-600 dark:bg-rose-950/50") : idle)}>
                    <span className="block font-semibold">{name}</span>
                    <span className="block text-sm text-slate-600 dark:text-slate-400">
                      לפי המשטר: {due ? "פועלת" : "אין שינוי במצב"} · דיווח: {seen}
                    </span>
                    {missed && <span className="block text-sm font-semibold text-amber-800 dark:text-amber-300">{due ? "לא סימנתם שהיא תפעל" : "סימנתם שהיא תפעל"}</span>}
                  </button>
                  {picked && (
                    <p role="status" className="!mt-2 !mb-2 px-1">
                      {right ? `נכון. ${s.odd.why}` : "כאן הדיווח תואם את המשטר. השוו בין המשטר לדיווח בכל מערכת."}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => choose((at + 1) % SCENARIOS.length)} className={primary}>
            לאירוע הבא
          </button>
        </>
      )}
      <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">משטר לדוגמה, מקוצר לשמונה מערכות. הוא נגזר מהטבלה הכללית שבהוראת נציב כבאות 536, גרסה 4. בבניין אמיתי קובע המשטר שאושר לו.</p>
    </section>
  );
}
