"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { buttonClass } from "@electricademy/ui";
import { Mixed } from "./Mixed";
import { readStored, subscribeStored } from "./useStored";

export interface DeckQuestion {
  id: string;
  question: string;
  unit: string;
  href: string;
}

/** Practice for the defence: a random question, and the ones the learner marked to come back to. */
export function ExaminerDeck({ questions }: { questions: DeckQuestion[] }) {
  const [at, setAt] = useState<number | null>(null);
  const marks = useSyncExternalStore(
    subscribeStored,
    () => questions.map((q) => readStored(`fp-examiner-${q.id}`) ?? "").join(","),
    () => "",
  ).split(",");
  const revisit = questions.filter((_, i) => marks[i] === "revisit");
  const draw = () => {
    // Questions already explained come up only when nothing else is left.
    const left = questions.map((_, i) => i).filter((i) => marks[i] !== "explained" && i !== at);
    const pool = left.length > 0 ? left : questions.map((_, i) => i);
    setAt(pool[Math.floor(Math.random() * pool.length)] ?? null);
  };
  const shown = at === null ? null : questions[at];
  const link = "inline-flex min-h-11 items-center font-semibold text-brand-700 underline dark:text-brand-300";
  return (
    <section aria-label="תרגול שאלות בוחן" className="lesson-widget my-8 rounded-2xl bg-white p-5 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <h3 className="!mt-0 text-lg font-bold">תרגול להגנה: {questions.length} שאלות מכל הקורס</h3>
      <div aria-live="polite">
        {shown && (
          <div className="my-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{shown.unit}</p>
            <p className="text-lg font-bold"><Mixed text={shown.question} /></p>
            <Link href={shown.href} className={link}>לנקודות לתשובה, ביחידה</Link>
          </div>
        )}
      </div>
      <button type="button" onClick={draw} className={buttonClass("primary", "mt-2 min-h-11")}>
        {shown ? "שאלה אחרת" : "שאלה אקראית"}
      </button>
      <h4 className="mt-5 font-bold">סימנתם לחזור אליהן</h4>
      {revisit.length === 0 ? (
        <p className="text-sm">אין עכשיו שאלות מסומנות. בכל שאלת בוחן אפשר לסמן &quot;לחזור לזה&quot;.</p>
      ) : (
        <ul className="!my-0 !list-none !ps-0">
          {revisit.map((q) => (
            <li key={q.id} className="!my-0">
              <Link href={q.href} className={link}><span><Mixed text={q.question} /> ({q.unit})</span></Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
