"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { Mixed } from "./Mixed";
import { useStored, useTicks } from "./useStored";

const choiceBase = "min-h-12 w-full rounded-xl px-4 py-3 text-start ring-1 transition";
const choiceIdle = "bg-white ring-slate-300 hover:bg-slate-50 dark:bg-slate-900 dark:ring-slate-700 dark:hover:bg-slate-800";
const choiceRight = "bg-emerald-50 ring-2 ring-emerald-600 dark:bg-emerald-950/50 dark:ring-emerald-500";
const choiceWrong = "bg-rose-50 ring-2 ring-rose-600 dark:bg-rose-950/50 dark:ring-rose-500";
const choiceDim = "bg-white opacity-60 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700";
const box = "lesson-widget my-8 rounded-2xl bg-white p-5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800";
const eyebrow = "mb-1 text-xs font-semibold text-brand-700 dark:text-brand-300";

/**
 * "Guess before you calculate": the learner commits to an answer, reads the worked example (the children),
 * and only then gets feedback on what they guessed. The example opens with the guess, or with "I'm not sure";
 * without JavaScript it is open from the start.
 */
export function Predict({
  question,
  choices,
  answer,
  feedback,
  children,
}: {
  question: string;
  choices: string[];
  answer: number;
  /** What to tell the learner for each choice, after the worked example. */
  feedback: string[];
  children: ReactNode;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [unsure, setUnsure] = useState(false);
  const open = picked !== null || unsure;
  return (
    <>
      <section className={cn(box, "bg-brand-50/60 dark:bg-brand-950/30")}>
        <p className={eyebrow}>נחשו לפני שמחשבים</p>
        <h2 className="!mt-0 !mb-4 !text-base font-semibold">
          <Mixed text={question} />
        </h2>
        <div role="group" aria-label="אפשרויות" className="grid gap-2 sm:grid-cols-2">
          {choices.map((c, i) => (
            <button key={i} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className={cn(choiceBase, picked === i ? "bg-brand-50 ring-2 ring-brand-600 dark:bg-brand-950/50" : choiceIdle)}>
              <Mixed text={c} />
            </button>
          ))}
        </div>
        <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {picked !== null ? <>ניחשתם: <Mixed text={choices[picked]!} />. עכשיו נבדוק.</> : unsure ? "הפתרון פתוח למטה." : "ניחוש לוקח כמה שניות, ואין עליו ציון. הפתרון ייפתח אחריו."}
        </p>
        {!open && (
          <button type="button" onClick={() => setUnsure(true)} className="mt-1 min-h-11 font-semibold text-brand-700 underline dark:text-brand-300">
            לא בטוחים? להציג את הפתרון
          </button>
        )}
      </section>
      <noscript>
        <style>{".predict-solution{display:block!important}"}</style>
      </noscript>
      <div hidden={!open} className="predict-solution">
        {children}
      </div>
      {picked === null && unsure && (
        <aside className="lesson-widget my-6 rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-300 dark:bg-emerald-950/40 dark:ring-emerald-800">
          <strong>התשובה: <Mixed text={choices[answer]!} />.</strong> <Mixed text={feedback[answer] ?? ""} />
        </aside>
      )}
      {picked !== null && (
        <aside className={cn("lesson-widget my-6 rounded-xl p-4 ring-1", picked === answer ? "bg-emerald-50 ring-emerald-300 dark:bg-emerald-950/40 dark:ring-emerald-800" : "bg-amber-50 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800")}>
          <p>
            <strong>
              {picked === answer ? "נכון. " : "לא בדיוק. "}ניחשתם: <Mixed text={choices[picked]!} />.
            </strong>{" "}
            <Mixed text={feedback[picked] ?? ""} />
          </p>
        </aside>
      )}
    </>
  );
}

export interface RecallQuestion {
  q: string;
  choices: string[];
  answer: number;
  /** Shown after any choice, right or wrong. */
  why: string;
}

/**
 * Opens a unit with one to three short questions from memory: what the learner knows from before, or
 * remembers from earlier units. One try each, no score, and a link back to where it was taught.
 */
export function Recall({ title = "מה זוכרים מהיחידות הקודמות?", intro, questions, link }: { title?: string; intro?: string; questions: RecallQuestion[]; link?: { text: string; href: string } }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const id = useId();
  const missed = questions.some((question, i) => picked[i] !== undefined && picked[i] !== question.answer);
  return (
    <section className={box} aria-labelledby={id}>
      <p className={eyebrow}>לפני שמתחילים</p>
      <h2 id={id} className="!mt-0 !mb-1 !text-lg font-bold">
        {title}
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{intro ?? "ענו מהזיכרון. אין ציון, וזה לוקח פחות מדקה."}</p>
      <ol className="mt-4 !list-none space-y-6 !ps-0">
        {questions.map((question, i) => {
          const mine = picked[i];
          return (
            <li key={i}>
              <p id={`${id}-${i}`} className="mb-3 font-semibold">
                <Mixed text={question.q} />
              </p>
              <div role="group" aria-labelledby={`${id}-${i}`} className="grid gap-2 sm:grid-cols-3">
                {question.choices.map((c, k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={mine !== undefined}
                    aria-pressed={mine === k}
                    onClick={() => setPicked((now) => ({ ...now, [i]: k }))}
                    className={cn(choiceBase, mine === undefined ? choiceIdle : k === question.answer ? choiceRight : k === mine ? choiceWrong : choiceDim)}
                  >
                    <Mixed text={c} />
                  </button>
                ))}
              </div>
              <p role="status" className="mt-2 text-sm">
                {mine !== undefined && (
                  <>
                    <strong>{mine === question.answer ? "נכון." : <>התשובה: <Mixed text={question.choices[question.answer]!} />.</>}</strong> <Mixed text={question.why} />
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ol>
      {missed && link && (
        <p className="mt-3 text-sm">
          לחזרה:{" "}
          <Link href={link.href} className="font-semibold text-brand-700 underline dark:text-brand-300">
            {link.text}
          </Link>
        </p>
      )}
    </section>
  );
}

/**
 * "Find the mistake", in two steps: first where the mistake is, then what fixes it. The second step
 * appears only after the first is answered correctly, so its wording cannot give the first away.
 */
export function FindMistake({
  intro,
  lines,
  wrong,
  wrongWhy,
  carried = [],
  question,
  choices,
  answer,
  explanations,
}: {
  intro: string;
  /** The lines of the solution being checked. */
  lines: string[];
  /** Index of the line with the mistake. */
  wrong: number;
  /** Shown once the line is found. */
  wrongWhy: string;
  /** Lines whose number is wrong only because it follows from the mistake. */
  carried?: number[];
  /** Step 2. */
  question: string;
  choices: string[];
  answer: number;
  /** One explanation per choice of step 2. */
  explanations: string[];
}) {
  const [line, setLine] = useState<number | null>(null);
  const [fix, setFix] = useState<number | null>(null);
  const found = line === wrong;
  return (
    <section className={box}>
      <p className={eyebrow}>מצאו את הטעות · שלב {found ? 2 : 1} מתוך 2</p>
      <p className="mb-4 font-semibold">
        <Mixed text={intro} /> באיזו שורה הטעות?
      </p>
      <ol className="space-y-2">
        {lines.map((text, i) => (
          <li key={i}>
            <button
              type="button"
              disabled={found}
              aria-pressed={line === i}
              onClick={() => setLine(i)}
              className={cn(choiceBase, "flex items-baseline gap-3", found && i === wrong ? choiceWrong : line === i && !found ? choiceWrong : found ? choiceDim : choiceIdle)}
            >
              <span aria-hidden className="font-mono text-sm font-bold text-slate-600 dark:text-slate-400">
                {i + 1}
              </span>
              <span className="min-w-0">
                <Mixed text={text} />
              </span>
              {found && i === wrong && <span className="ms-auto shrink-0 rounded-full bg-rose-700 px-2 py-0.5 text-xs font-bold text-white">הטעות</span>}
            </button>
          </li>
        ))}
      </ol>
      <p role="status" className="mt-3 text-sm">
        {line === null ? "" : found ? <><strong>נכון, שורה {wrong + 1}.</strong> <Mixed text={wrongWhy} /></> : carried.includes(line) ? <><strong>המספר בשורה הזאת שגוי, אבל רק כי הוא נגרר.</strong> חפשו איפה הטעות נולדה.</> : <><strong>לא בשורה הזאת.</strong> חשבו אותה מחדש מהנתונים, והשוו.</>}
      </p>
      {found && (
        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
          <p className="mb-3 font-semibold">
            <Mixed text={question} />
          </p>
          <div role="group" aria-label="אפשרויות" className="grid gap-2">
            {choices.map((c, i) => (
              <button key={i} type="button" disabled={fix === answer} aria-pressed={fix === i} onClick={() => setFix(i)} className={cn(choiceBase, fix === null ? choiceIdle : i === fix ? (i === answer ? choiceRight : choiceWrong) : fix === answer ? choiceDim : choiceIdle)}>
                <Mixed text={c} />
              </button>
            ))}
          </div>
          <p role="status" className="mt-3 text-sm">
            {fix !== null && (
              <>
                <strong>{fix === answer ? "נכון." : "לא בדיוק."}</strong> <Mixed text={explanations[fix] ?? ""} />
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}

/**
 * A question the examiner is likely to ask about the learner's own project. Answered aloud; the points
 * are revealed afterwards and the learner rates themselves. The rating is kept in this browser.
 */
export function ExaminerQuestion({ id, about, question, points }: { id: string; about?: string; question: ReactNode; points: ReactNode[] }) {
  const [open, setOpen] = useState(false);
  const [mark, setMark] = useStored<"" | "explained" | "revisit">(`fp-examiner-${id}`, "");
  return (
    <section className={box}>
      <p className={eyebrow}>שאלת בוחן{about ? ` · ${about}` : ""}</p>
      <p className="mb-2 text-lg font-bold">{typeof question === "string" ? <Mixed text={question} /> : question}</p>
      {mark === "revisit" && !open && <p className="mb-1 text-sm font-bold text-amber-800 dark:text-amber-200">סימנתם לחזור לזה</p>}
      {mark === "explained" && !open && <p className="mb-1 text-sm font-bold text-emerald-800 dark:text-emerald-300">✓ כבר הסברתם את זה</p>}
      <p className="text-sm text-slate-600 dark:text-slate-400">ענו בקול, כמו בהגנה על הפרויקט. אחר כך בדקו את עצמכם.</p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-4 min-h-11 rounded-xl px-4 font-semibold text-brand-700 ring-1 ring-brand-300 dark:text-brand-300 dark:ring-brand-800">
          עניתי, להציג נקודות לתשובה
        </button>
      ) : (
        <>
          <p className="mt-4 mb-1 text-sm font-bold">נקודות לתשובה</p>
          <ul className="list-disc space-y-1 ps-6">
            {points.map((p, i) => (
              <li key={i}>{typeof p === "string" ? <Mixed text={p} /> : p}</li>
            ))}
          </ul>
          <div role="group" aria-label="איך הלך" className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" aria-pressed={mark === "explained"} onClick={() => setMark("explained")} className={cn(choiceBase, mark === "explained" ? choiceRight : choiceIdle)}>
              הסברתי בלי להציץ
            </button>
            <button type="button" aria-pressed={mark === "revisit"} onClick={() => setMark("revisit")} className={cn(choiceBase, mark === "revisit" ? "bg-amber-50 ring-2 ring-amber-500 dark:bg-amber-950/50" : choiceIdle)}>
              לחזור לזה
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export interface ChecklistItem {
  text: string;
  /** Checked by the site from the project file: true / false. Omitted for items the learner ticks. */
  auto?: boolean;
  /** For an automatic item that fails: what is missing. */
  note?: string;
}

/** The unit's checklist before submission. Automatic items come from the project file; the rest are kept in this browser. */
export function Checklist({ id, title, items }: { id: string; title: string; items: ChecklistItem[] }) {
  const [ticked, toggle] = useTicks(`fp-checklist-${id}`);
  const groupId = useId();
  const done = items.filter((item, i) => (item.auto === undefined ? ticked.has(String(i)) : item.auto)).length;
  return (
    <section className={box} aria-labelledby={groupId}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={groupId} className="text-lg font-bold">
          {title}
        </h2>
        <span className="shrink-0 font-mono text-sm font-bold" aria-label={`${done} מתוך ${items.length} סומנו`}>
          <bdi dir="ltr">
            {done}/{items.length}
          </bdi>
        </span>
      </div>
      <ul className="space-y-1">
        {items.map((item, i) =>
          item.auto === undefined ? (
            <li key={i}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1">
                <input type="checkbox" checked={ticked.has(String(i))} onChange={() => toggle(String(i))} className="size-5 shrink-0 accent-brand-700" />
                <span>
                  <Mixed text={item.text} />
                </span>
              </label>
            </li>
          ) : (
            <li key={i} className="flex min-h-11 items-center gap-3 px-1">
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded text-xs font-bold text-white", item.auto ? "bg-emerald-700" : "bg-rose-700")}>
                {item.auto ? "✓" : "✕"}
              </span>
              <span>
                <Mixed text={item.text} />
                <span className="block text-xs text-slate-600 dark:text-slate-400">
                  {item.auto ? "נבדק מהתיק" : `נבדק מהתיק: ${item.note ?? "חסר"}`}
                </span>
              </span>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

/** A single check question in the course's lessons; numbers and units in its texts stay left to right. */
export function Quiz({
  question,
  choices,
  answer,
  explanation,
  hints,
}: {
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
  /** What to tell the learner for each wrong choice; the entry of the right choice is not used. */
  hints?: string[];
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === answer;
  return (
    <section className={box}>
      <p className={eyebrow}>שאלת בדיקה</p>
      <p className="mb-4 font-semibold">
        <Mixed text={question} />
      </p>
      <div role="group" aria-label="תשובות" className="grid gap-2 sm:grid-cols-2">
        {choices.map((c, i) => (
          <button key={i} type="button" disabled={right} aria-pressed={picked === i} onClick={() => setPicked(i)} className={cn(choiceBase, picked === null ? choiceIdle : i === picked ? (right ? choiceRight : choiceWrong) : right ? choiceDim : choiceIdle)}>
            <Mixed text={c} />
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 text-sm">
        {picked !== null && (right ? <><strong>נכון.</strong> <Mixed text={explanation} /></> : <><strong>לא בדיוק.</strong> <Mixed text={hints?.[picked] ?? "נסו שוב."} /></>)}
      </p>
    </section>
  );
}
