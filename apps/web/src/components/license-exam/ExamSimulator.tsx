"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Clock, Eye, EyeOff, Flag } from "lucide-react";
import { Badge, Button, buttonClass, Card, cn } from "@electricademy/ui";
import { EXAM_LEVELS, EXAM_TOPICS, type ExamLevel, type ExamTopic } from "@electricademy/content/license-exam";
import type { ClientQuestion } from "@/lib/licenseExam";
import { drawExam, gradeExam, type ExamGrade } from "@/lib/licenseExamActions";
import { Modal } from "@/components/Modal";
import { Night } from "@/components/Night";
import { PageHead } from "@/components/PageHead";
import { BookmarkButton } from "./BookmarkButton";
import { LimitNotice, type Notice } from "./LimitNotice";
import { chip } from "@/components/categories/chip";
import { ChoiceCards, ExamPlayer, MapCell, MapKey, showNotice, startButton } from "./ExamPlayer";
import { DiscussionLink, KeyNote, OptionList, QuestionStem, type OptionState } from "./Question";
import { useExamStorage, type ExamHistoryEntry } from "./storage";
import { CookieSettingsButton } from "@/components/consent/ConsentManager";
import { useConsent } from "@/lib/consent/store";

/** The licensing exam lasts 3.5 hours; the pass mark is 80%. */
export const EXAM_MINUTES = 210;
export const PASS_MARK = 80;

const TIME_LIMITS = [
  { value: EXAM_MINUTES, title: "3.5 שעות", note: "כמו בבחינה האמיתית" },
  { value: 0, title: "ללא הגבלת זמן", note: "השעון סופר כמה זמן עבר" },
];

type Phase = { name: "setup" } | { name: "running" } | { name: "done"; grade: ExamGrade; seconds: number };
type Filter = "all" | "unanswered" | "flagged";
type ReviewFilter = "all" | "flagged" | "unanswered" | "wrong" | "right" | "unkeyed";

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;

export function ExamSimulator({ poolSizes, examSize, bankVersion, initialLevel = null }: { poolSizes: Record<ExamLevel, number>; examSize: number; bankVersion: string | null; /** Chosen on the way here. */ initialLevel?: ExamLevel | null }) {
  const store = useExamStorage();
  const [phase, setPhase] = useState<Phase>({ name: "setup" });
  // defaults to the licence level the learner chose last time (stored in this browser)
  const [chosenLevel, setLevel] = useState<ExamLevel | null>(initialLevel);
  const level = chosenLevel ?? store.level ?? "technician";
  const [minutes, setMinutes] = useState(EXAM_MINUTES);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [current, setCurrent] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [hideClock, setHideClock] = useState(false);
  const [sheet, setSheet] = useState<Filter | null>(null);
  const [panelFilter, setPanelFilter] = useState<Filter>("all");
  // screen-reader announcements: time warnings interrupt (assertive); question changes do not (polite)
  const [announce, setAnnounce] = useState("");
  const [navAnnounce, setNavAnnounce] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<Notice | null>(null);
  // signed by the server with the drawn questions; gradeExam needs it
  const [ticket, setTicket] = useState("");
  const [pending, startTransition] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const submitted = useRef(false);
  /** The clock ran out: the answers are locked and only the submission is left. */
  const [timeUp, setTimeUp] = useState(false);
  const warned = useRef(new Set<number>());

  const start = () => {
    setError(null);
    store.setLevel(level);
    startTransition(async () => {
      try {
        const drawn = await drawExam(level);
        if (!drawn.ok) {
          setError(drawn.retry === "day" ? { ...drawn, message: `אי אפשר להתחיל היום בחינה נוספת: כל בחינה משתמשת ב־${examSize} תשובות מהמכסה היומית. המכסה מתחדשת הלילה בחצות.` } : drawn);
          showNotice();
          return;
        }
        setQuestions(drawn.questions);
        setTicket(drawn.ticket);
        setAnswers({});
        setFlags(new Set());
        setCurrent(0);
        setStartedAt(Date.now());
        setNow(Date.now());
        submitted.current = false;
        setTimeUp(false);
        warned.current = new Set();
        setPhase({ name: "running" });
        window.scrollTo({ top: 0 });
      } catch {
        setError({ message: "לא הצלחנו להכין בחינה. נסו שוב." });
        showNotice();
      }
    });
  };

  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const remaining = minutes ? Math.max(0, minutes * 60 - elapsed) : null;
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  const submit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    setError(null);
    setSheet(null);
    const seconds = Math.floor((Date.now() - startedAt) / 1000);
    startTransition(async () => {
      try {
        const grade = await gradeExam({ ticket, answers });
        if (!grade.ok) {
          submitted.current = false;
          setError(grade);
          return;
        }
        store.addHistory({
          at: new Date().toISOString(),
          level,
          total: questions.length,
          answered: Object.keys(answers).length,
          keyed: grade.keyed,
          correct: grade.correct,
          seconds,
        });
        setConfirming(false);
        setPhase({ name: "done", grade, seconds });
        window.scrollTo({ top: 0 });
      } catch {
        submitted.current = false;
        setError({ message: "ההגשה נכשלה. בדקו את החיבור ונסו שוב; התשובות נשמרו בדף." });
      }
    });
  }, [answers, level, questions, startedAt, store, ticket]);

  // clock: warnings at 30, 5 and 1 minutes left, and auto-submit at 0
  const submitRef = useRef(submit);
  const unansweredRef = useRef(unansweredCount);
  useEffect(() => {
    submitRef.current = submit;
    unansweredRef.current = unansweredCount;
  }, [submit, unansweredCount]);
  useEffect(() => {
    if (phase.name !== "running") return;
    const deadline = minutes ? startedAt + minutes * 60_000 : null;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!deadline) return;
      const left = Math.ceil((deadline - t) / 1000);
      for (const mark of [1800, 300, 60]) {
        if (left <= mark && !warned.current.has(mark)) {
          warned.current.add(mark);
          const msg = mark === 1800 ? "נותרו 30 דקות" : mark === 300 ? `נותרו 5 דקות · ${unansweredRef.current} ללא תשובה` : "נותרה דקה אחת";
          setAnnounce(msg);
          if (mark === 1800) setToast(msg);
        }
      }
      if (left <= 0) {
        setAnnounce("הזמן נגמר, הבחינה מוגשת");
        // once: after a failure the learner submits again from the dialog
        window.clearInterval(id);
        setExiting(false);
        setTimeUp(true);
        setConfirming(true);
        submitRef.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase.name, minutes, startedAt]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // warn before leaving
  useEffect(() => {
    if (phase.name !== "running") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase.name]);

  const go = useCallback(
    (i: number) => {
      const next = Math.min(Math.max(i, 0), questions.length - 1);
      setCurrent(next);
      setNavAnnounce(`שאלה ${next + 1} מתוך ${questions.length}`);
      setSheet(null);
      topRef.current?.scrollIntoView({ block: "start" });
    },
    [questions.length],
  );

  /** The question overview: the side panel on wide screens, a bottom sheet on phones. */
  const openOverview = (filter: Filter) => {
    setPanelFilter(filter);
    if (window.matchMedia("(min-width: 1024px)").matches) panelRef.current?.focus();
    else setSheet(filter);
  };

  const toggleFlag = useCallback((n: number) => {
    setFlags((f) => {
      const next = new Set(f);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  }, []);

  // keyboard: 1-4 answer, ← next, → previous (right-to-left page), F flag
  useEffect(() => {
    if (phase.name !== "running" || confirming || sheet || exiting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const q = questions[current];
      if (!q) return;
      if (/^[1-4]$/.test(e.key)) setAnswers((a) => ({ ...a, [q.n]: Number(e.key) }));
      else if (e.key === "ArrowLeft") go(current + 1);
      else if (e.key === "ArrowRight") go(current - 1);
      else if (e.key.toLowerCase() === "f" || e.key === "כ") toggleFlag(q.n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.name, confirming, sheet, exiting, questions, current, go, toggleFlag]);

  if (phase.name === "setup") {
    return (
      <>
        <Night />
        <PageHead
          className="mb-8"
          scene="dry"
          crumbs={<Link href="/license-exam">סימולטור בחינות רישוי</Link>}
          title="סימולציית בחינה"
          subtitle="אותם תנאים כמו בבחינה האמיתית. השעון מתחיל רק כשלוחצים על הכפתור."
        />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
          <div className="space-y-8">
            <ChoiceCards
              name="level"
              legend="לאיזה רישיון אתם ניגשים?"
              className="sm:grid-cols-3"
              value={level}
              onChange={setLevel}
              options={(Object.keys(EXAM_LEVELS) as ExamLevel[]).map((l) => ({ value: l, title: EXAM_LEVELS[l].title, note: `${poolSizes[l].toLocaleString("he-IL")} שאלות במאגר` }))}
            />
            <ChoiceCards name="minutes" legend="זמן" className="sm:grid-cols-2" value={minutes} onChange={setMinutes} options={TIME_LIMITS} />
          </div>
          <section aria-labelledby="exam-terms" className="rounded-2xl bg-slate-900 p-6 lg:sticky lg:top-24">
            <h2 id="exam-terms" className="text-xl font-black">
              הבחינה שלכם
            </h2>
            <dl className="mt-4 divide-y divide-slate-700">
              {[
                ["רישיון", EXAM_LEVELS[level].title],
                ["שאלות", `${examSize}, באקראי${bankVersion ? ` ממאגר ${bankVersion}` : ""}`],
                ["זמן", minutes ? "3.5 שעות" : "ללא הגבלה"],
                ["ציון עובר", String(PASS_MARK)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-slate-300">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <Button variant="spark" onClick={start} disabled={pending} className={startButton}>
              {pending ? "מכינים בחינה…" : `התחלת בחינה`}
            </Button>
            <div id="start-notice">
              <LimitNotice notice={error} className="mt-4" />
            </div>
            <p className="mt-4 text-sm text-slate-300">שאלה בלי תשובה נספרת כשגויה. הבחינה לא נשמרת אם סוגרים את הדף לפני ההגשה.</p>
          </section>
        </div>
        <div className="mt-10">
          <History entries={store.history} />
        </div>
      </>
    );
  }

  if (phase.name === "done") {
    return (
      <Results
        questions={questions}
        answers={answers}
        flags={flags}
        grade={phase.grade}
        seconds={phase.seconds}
        level={level}
        onRestart={() => setPhase({ name: "setup" })}
      />
    );
  }

  const q = questions[current]!;
  const stateOf = (c: number): OptionState => (answers[q.n] === c ? "selected" : "idle");
  // calm until the last five minutes, and even then not red
  const late = remaining !== null && remaining <= 300;
  const timerTone = late ? "text-spark-300" : "";
  const isLast = current === questions.length - 1;
  const overviewProps = { questions, answers, flags, current, onJump: go };

  const submitButton = (
    <Button variant="spark" onClick={() => setConfirming(true)} disabled={pending}>
      סיום והגשה
    </Button>
  );

  return (
    <div>
      {/* the site's own head is hidden in focus mode */}
      <h1 className="sr-only">סימולציית בחינה</h1>
      <p className="sr-only" aria-live="assertive">
        {announce}
      </p>
      <p className="sr-only" aria-live="polite">
        {navAnnounce}
      </p>

      <ExamPlayer
        topRef={topRef}
        onExit={() => setExiting(true)}
        exitLabel="יציאה מהבחינה"
        title={
          <>
            שאלה {current + 1} מתוך {questions.length}
            <span className="ms-2 hidden text-sm font-normal text-slate-300 sm:inline">· {EXAM_LEVELS[level].title}</span>
          </>
        }
        status={
          <>
            {(!hideClock || late) && (
              <span className={cn("flex items-center gap-2 text-lg font-bold tabular-nums", timerTone)}>
                <Clock className="size-4 max-sm:hidden" aria-hidden />
                <span dir="ltr" role="timer" aria-label={remaining !== null ? "זמן שנותר" : "זמן שעבר"}>
                  {remaining !== null ? clock(remaining) : clock(elapsed)}
                </span>
              </span>
            )}
            <button type="button" onClick={() => setHideClock((h) => !h)} aria-pressed={hideClock} aria-label="הסתרת השעון" title="הסתרת השעון" className="grid size-11 place-items-center rounded-lg text-slate-300 hover:bg-slate-800">
              {hideClock ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </>
        }
        share={answeredCount / questions.length}
        shareLabel="שאלות שנענו"
        panelRef={panelRef}
        panelLabel="סקירת שאלות"
        panel={
          <>
            <p className="text-lg font-black tabular-nums">
              נענו {answeredCount} מתוך {questions.length}
            </p>
            <Overview {...overviewProps} filter={panelFilter} onFilter={setPanelFilter} />
            <div className="mt-auto space-y-3">
              <p className="text-sm text-slate-400">מקלדת: 1–4 תשובה · חיצים מעבר · F סימון</p>
              <Button className="min-h-11 w-full" variant="secondary" onClick={() => setConfirming(true)} disabled={pending}>
                הגשת הבחינה
              </Button>
            </div>
          </>
        }
        bottom={
          <div className="grid h-16 grid-cols-3 items-center gap-2 px-3">
            <Button variant="secondary" onClick={() => go(current - 1)} disabled={current === 0}>
              → הקודמת
            </Button>
            <Button ref={reviewRef} variant="ghost" className="flex-col gap-0! px-1! whitespace-nowrap" onClick={() => setSheet("all")} aria-haspopup="dialog">
              <span>סקירה והגשה</span>
              <span className="text-xs font-normal tabular-nums">נענו {answeredCount}</span>
            </Button>
            {isLast ? submitButton : <Button onClick={() => go(current + 1)}>הבאה ←</Button>}
          </div>
        }
      >
        {late && remaining > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 font-semibold text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
            <span>
              נותרו {Math.ceil(remaining / 60)} דקות · {unansweredCount} ללא תשובה
            </span>
            {unansweredCount > 0 && (
              <button type="button" className="min-h-8 underline" onClick={() => openOverview("unanswered")}>
                הצגת השאלות ללא תשובה
              </button>
            )}
          </div>
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-2xl font-black">שאלה {current + 1}</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {EXAM_TOPICS[q.topic].title} · במאגר {q.n}
              {q.serial && ` · קוד ${q.serial}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleFlag(q.n)}
            aria-pressed={flags.has(q.n)}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-bold",
              flags.has(q.n) ? "bg-spark-300 text-slate-950" : "bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
            )}
          >
            <Flag className="size-4" aria-hidden fill={flags.has(q.n) ? "currentColor" : "none"} /> {flags.has(q.n) ? "מסומנת" : "סימון"}
          </button>
        </div>
        <QuestionStem q={q} />
        <OptionList q={q} stateOf={stateOf} onPick={(c) => setAnswers((a) => ({ ...a, [q.n]: c }))} />
        <div className="hidden justify-between gap-2 border-t border-slate-200 pt-6 lg:flex dark:border-slate-800">
          <Button variant="secondary" className="min-h-12 px-6" onClick={() => go(current - 1)} disabled={current === 0}>
            → הקודמת
          </Button>
          {isLast ? (
            submitButton
          ) : (
            <Button className="min-h-12 px-8" onClick={() => go(current + 1)}>
              הבאה ←
            </Button>
          )}
        </div>
      </ExamPlayer>

      {/* mobile overview sheet */}
      {sheet && (
        <Modal
          variant="sheet"
          title="סקירת שאלות"
          onClose={() => setSheet(null)}
          returnFocus={reviewRef}
          className="night h-[85dvh]"
          headerExtra={
            <span className={cn("ms-auto font-bold tabular-nums", timerTone)} dir="ltr">
              {remaining !== null ? clock(remaining) : clock(elapsed)}
            </span>
          }
        >
          <div className="flex-1 overflow-y-auto px-5 py-2">
            <Overview {...overviewProps} filter={sheet} onFilter={setSheet} />
          </div>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <Button
              className="w-full"
              onClick={() => {
                setSheet(null);
                setConfirming(true);
              }}
            >
              הגשת הבחינה
            </Button>
          </div>
        </Modal>
      )}

      {toast && (
        // visual only: the same warning is announced through the assertive region above
        <div aria-hidden className="fixed inset-x-4 top-20 z-40 mx-auto max-w-sm rounded-xl bg-amber-100 p-3 text-center text-sm font-semibold text-amber-900 shadow-lg dark:bg-amber-950 dark:text-amber-100">
          {toast}
        </div>
      )}

      {confirming && (
        <Modal title={timeUp ? "הזמן נגמר" : "להגיש את הבחינה?"} onClose={() => !timeUp && !pending && setConfirming(false)} returnFocus={reviewRef}>
          <div className="space-y-4 px-5 pb-5">
            {timeUp && <p>{pending ? "מגישים את הבחינה…" : "התשובות שלכם שמורות בדף הזה. נשאר רק להגיש."}</p>}
            {remaining !== null && !timeUp && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                נותר זמן: <span dir="ltr" className="tabular-nums">{clock(remaining)}</span>
              </p>
            )}
            <ul className={cn("divide-y divide-slate-200 bg-slate-100 dark:bg-slate-800 dark:divide-slate-800", timeUp && "hidden")}>
              <li className="flex justify-between p-3">
                <span>נענו</span>
                <strong className="tabular-nums">{answeredCount}</strong>
              </li>
              <li>
                <button
                  type="button"
                  className="flex w-full justify-between p-3 text-start"
                  onClick={() => {
                    setConfirming(false);
                    openOverview("unanswered");
                  }}
                >
                  <span>
                  ללא תשובה <span aria-hidden>›</span>
                </span>
                  <strong className="tabular-nums">{unansweredCount}</strong>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="flex w-full justify-between p-3 text-start"
                  onClick={() => {
                    setConfirming(false);
                    openOverview("flagged");
                  }}
                >
                  <span>
                  מסומנות <span aria-hidden>›</span>
                </span>
                  <strong className="tabular-nums">{flags.size}</strong>
                </button>
              </li>
            </ul>
            {unansweredCount > 0 && !timeUp && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
                שאלה בלי תשובה נספרת כשגויה, עדיף לנחש. XP על בחינה מקבלים רק כשעונים על כל השאלות.
              </p>
            )}
            <LimitNotice notice={error} />
            <div className="flex gap-2">
              {!timeUp && (
                <Button variant={unansweredCount ? "primary" : "secondary"} onClick={() => setConfirming(false)} disabled={pending} data-autofocus={unansweredCount > 0 || undefined}>
                  חזרה לבחינה
                </Button>
              )}
              <Button variant={unansweredCount && !timeUp ? "secondary" : "spark"} onClick={submit} disabled={pending} data-autofocus={unansweredCount === 0 || undefined}>
                {pending ? "מגישים…" : error ? "ניסיון נוסף" : "הגשה סופית"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {exiting && (
        <Modal title="לצאת מהבחינה?" onClose={() => setExiting(false)}>
          <div className="space-y-4 px-5 pb-5">
            <p className="text-sm">הבחינה לא תישמר והתשובות יאבדו.</p>
            <div className="flex gap-2">
              <Button onClick={() => setExiting(false)} data-autofocus>
                חזרה לבחינה
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setExiting(false);
                  setPhase({ name: "setup" });
                }}
              >
                יציאה
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Question chips with filters. State shows by fill (answered), a flag badge, and a ring (current). */
function Overview({
  questions,
  answers,
  flags,
  current,
  onJump,
  filter,
  onFilter,
}: {
  questions: ClientQuestion[];
  answers: Record<number, number>;
  flags: Set<number>;
  current: number;
  onJump: (i: number) => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
}) {
  const unanswered = questions.filter((q) => !answers[q.n]).length;
  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "הכול", count: questions.length },
    { id: "unanswered", label: "ללא תשובה", count: unanswered },
    { id: "flagged", label: "מסומנות", count: flags.size },
  ];
  const shown = questions
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => (filter === "unanswered" ? !answers[q.n] : filter === "flagged" ? flags.has(q.n) : true));
  return (
    <div className="space-y-4">
      <div className="flex gap-1.5" role="group" aria-label="סינון שאלות">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={filter === t.id}
            onClick={() => onFilter(t.id)}
            className={cn(
              "min-h-9 flex-auto rounded-md px-2 text-xs font-semibold whitespace-nowrap",
              filter === t.id ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "",
            )}
          >
            {t.label} <span className="tabular-nums">({t.count})</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-600 dark:text-slate-400">{filter === "unanswered" ? "כל השאלות נענו" : "אין שאלות מסומנות"}</p>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {shown.map(({ q, i }) => {
            const answered = Boolean(answers[q.n]);
            const flagged = flags.has(q.n);
            return (
              <MapCell
                key={q.n}
                i={i}
                current={i === current}
                look={answered ? "answered" : "empty"}
                mark={flagged && <Flag fill="currentColor" />}
                label={`שאלה ${i + 1}${answered ? ", נענתה" : ", ללא תשובה"}${flagged ? ", מסומנת" : ""}`}
                onClick={() => onJump(i)}
              />
            );
          })}
        </div>
      )}
      <MapKey
        items={[
          { look: "bg-brand-400", name: "נענתה" },
          { look: "bg-slate-600", name: "ללא תשובה" },
          { look: "", name: "מסומנת", icon: <Flag aria-hidden className="size-3.5 text-spark-300" fill="currentColor" /> },
        ]}
      />
    </div>
  );
}

function Results({
  questions,
  answers,
  flags,
  grade,
  seconds,
  level,
  onRestart,
}: {
  questions: ClientQuestion[];
  answers: Record<number, number>;
  flags: Set<number>;
  grade: ExamGrade;
  seconds: number;
  level: ExamLevel;
  onRestart: () => void;
}) {
  const withKeys = useMemo(() => questions.map((q) => (grade.keys[q.n] ? { ...q, key: grade.keys[q.n] } : q)), [questions, grade.keys]);
  const wrongCount = withKeys.filter((q) => q.key && answers[q.n] && answers[q.n] !== q.key.answer).length;
  const blankCount = questions.filter((q) => !answers[q.n]).length;
  const [filter, setFilter] = useState<ReviewFilter>(wrongCount ? "wrong" : blankCount ? "unanswered" : "all");
  const pct = grade.keyed ? Math.round((grade.correct / grade.keyed) * 100) : null;
  const complete = grade.keyed === questions.length;
  const passed = pct !== null && pct >= PASS_MARK;
  const needed = Math.ceil((PASS_MARK / 100) * grade.keyed) - grade.correct;

  const weakest = useMemo(() => {
    const m = new Map<ExamTopic, { keyed: number; correct: number }>();
    for (const q of withKeys) {
      if (!q.key) continue;
      const t = m.get(q.topic) ?? { keyed: 0, correct: 0 };
      t.keyed++;
      if (answers[q.n] === q.key.answer) t.correct++;
      m.set(q.topic, t);
    }
    return [...m.entries()]
      .filter(([, t]) => t.correct < t.keyed)
      .sort((a, b) => a[1].correct / a[1].keyed - b[1].correct / b[1].keyed || b[1].keyed - a[1].keyed)
      .slice(0, 3);
  }, [withKeys, answers]);

  const FILTERS: { id: ReviewFilter; label: string; test: (q: ClientQuestion) => boolean }[] = [
    { id: "wrong", label: "שגויות", test: (q) => !!q.key && !!answers[q.n] && answers[q.n] !== q.key.answer },
    { id: "all", label: "הכול", test: () => true },
    { id: "right", label: "נכונות", test: (q) => !!q.key && answers[q.n] === q.key.answer },
    { id: "unanswered", label: "ללא תשובה", test: (q) => !answers[q.n] },
    { id: "flagged", label: "מסומנות", test: (q) => flags.has(q.n) },
    { id: "unkeyed", label: "ללא מפתח", test: (q) => !q.key },
  ];
  const active = FILTERS.find((f) => f.id === filter)!;
  const shown = withKeys.map((q, i) => ({ q, i })).filter(({ q }) => active.test(q));

  return (
    <div className="space-y-6">
      <header className="bleed night on-dark -mt-6 bg-[#0d1a4a] text-white">
        <div className="site-width mx-auto grid items-center gap-8 px-4 py-8 md:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_22rem] lg:gap-12 lg:py-12">
          {pct !== null && <ScoreRing pct={pct} passed={passed} />}
          <div className="space-y-3">
            <p className="text-brand-100">
              {EXAM_LEVELS[level].title} · {clock(seconds)}
            </p>
            <h1 className="text-4xl leading-tight font-black lg:text-6xl">{pct === null ? "הבחינה הוגשה" : !complete ? "ציון חלקי" : passed ? "עברתם את הבחינה" : "עוד לא עברתם"}</h1>
            {pct !== null && (
              <p className="text-lg text-brand-100">
                {grade.correct} נכונות מתוך {grade.keyed}
                {!complete && " שאלות שיש להן מפתח תשובות"}. ציון עובר: {PASS_MARK}.
                {blankCount > 0 && ` ${blankCount === 1 ? "שאלה אחת נשארה" : `${blankCount} שאלות נשארו`} בלי תשובה.`}
                {!passed && needed > 0 && <strong className="text-white"> חסרו {needed === 1 ? "תשובה נכונה אחת" : `${needed} תשובות נכונות`}.</strong>}
              </p>
            )}
            {grade.xp > 0 && <p className="font-bold text-spark-300">קיבלתם {grade.xp} XP על השלמת הבחינה</p>}
            <div className="flex flex-wrap gap-3 pt-2">
              {weakest.length > 0 && (
                <Link href={`/license-exam/practice?topic=${weakest.map(([t]) => t).join(",")}`} className={buttonClass("spark", "min-h-12 px-5")}>
                  תרגול הנושאים החלשים
                </Link>
              )}
              <Button variant={weakest.length > 0 ? "secondary" : "spark"} className="min-h-12 px-5" onClick={onRestart}>
                בחינה חדשה
              </Button>
            </div>
            <p className="text-sm text-slate-300">
              {grade.saved ? "הבחינה נשמרה בחשבון שלכם." : "הבחינה נשמרה בדפדפן הזה."} התשובות במפתח נוסחו בעזרת בינה מלאכותית ועוד לא נבדקו כולן.
            </p>
          </div>
          {weakest.length > 0 && (
            <section aria-labelledby="weakest" className="md:col-span-2 lg:col-span-1">
              <h2 id="weakest" className="mb-2 text-xl font-black">
                הנושאים לחיזוק
              </h2>
              <ul className="divide-y divide-white/15">
                {weakest.map(([topic, t]) => (
                  <li key={topic} className="relative py-3">
                    <p className="flex justify-between gap-3 font-semibold">
                      <Link href={`/license-exam/practice?topic=${topic}`} className="after:absolute after:inset-0 hover:text-spark-300 hover:underline">
                        <span className="sr-only">תרגול </span>
                        {EXAM_TOPICS[topic].title}
                      </Link>
                      <span className="shrink-0 text-slate-300 tabular-nums">
                        {t.correct} מתוך {t.keyed}
                      </span>
                    </p>
                    <div aria-hidden className="mt-2 h-1.5 rounded-full bg-white/15">
                      <div className="h-full rounded-full bg-brand-400" style={{ width: `${(t.correct / t.keyed) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div aria-hidden className="live-line rounded-none!" />
      </header>

      <section className="mx-auto max-w-[60rem] space-y-4 pt-4">
        <h2 className="text-2xl font-black">השאלות בבחינה</h2>
        <div className="flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:py-1 md:flex-wrap [&>*]:shrink-0" role="group" aria-label="סינון שאלות">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(chip(filter === f.id), "gap-1.5")}
            >
              {f.label} <span className="tabular-nums">({withKeys.filter(f.test).length})</span>
            </button>
          ))}
        </div>
        {shown.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">אין שאלות בסינון הזה.</p>}
        {shown.map(({ q, i }) => {
          const picked = answers[q.n] ?? null;
          const stateOf = (c: number): OptionState => {
            if (q.key) return c === q.key.answer ? "correct" : c === picked ? "wrong" : "dim";
            return c === picked ? "selected" : "dim";
          };
          return (
            <Card key={q.n} className="space-y-4 lg:p-8!">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-xl font-black">שאלה {i + 1}</h3>
                  <Badge tone="brand">{EXAM_TOPICS[q.topic].title}</Badge>
                </div>
                <div className="flex gap-2">
                  {flags.has(q.n) && (
                    <Badge tone="pro">
                      סימנתם
                    </Badge>
                  )}
                  {!picked && <Badge>לא נענתה</Badge>}
                  <BookmarkButton n={q.n} />
                </div>
              </div>
              <QuestionStem q={q} />
              <OptionList q={q} stateOf={stateOf} />
              <KeyNote k={q.key} picked={picked} />
              <DiscussionLink n={q.n} />
            </Card>
          );
        })}
      </section>
    </div>
  );
}

/** The score as a closed ring, with a tick at the pass mark. */
function ScoreRing({ pct, passed }: { pct: number; passed: boolean }) {
  const turn = (PASS_MARK / 100) * 360;
  return (
    <div className="relative mx-auto size-48 lg:size-60">
      <svg viewBox="0 0 120 120" aria-hidden className="size-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-white/15" />
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" pathLength={100} strokeDasharray={`${pct} 100`} className={passed ? "stroke-emerald-400" : "stroke-brand-400"} />
        <line x1="104" y1="60" x2="120" y2="60" strokeWidth="2.5" transform={`rotate(${turn} 60 60)`} className="stroke-spark-400" />
      </svg>
      <p className="absolute inset-0 grid place-content-center text-center">
        <span className="text-5xl font-black tabular-nums lg:text-6xl">
          <span className="sr-only">הציון: </span>
          {pct}
        </span>
        <span className="text-sm text-slate-300">מתוך 100</span>
      </p>
    </div>
  );
}

function History({ entries }: { entries: ExamHistoryEntry[] }) {
  const { choices } = useConsent();
  if (entries.length === 0) return null;
  return (
    <Card>
      <h2 className="mb-3 text-xl font-black">הבחינות האחרונות שלכם</h2>
      {!choices.functional && (
        <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
          ההיסטוריה נשמרת רק עד שתסגרו את הדף. כדי לשמור אותה בדפדפן, אשרו עוגיות פונקציונליות ב
          <CookieSettingsButton className="cursor-pointer font-semibold text-brand-700 underline underline-offset-2 dark:text-brand-300" />.
        </p>
      )}
      <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
        {entries.slice(0, 8).map((e) => {
          const pct = e.keyed ? Math.round((e.correct / e.keyed) * 100) : null;
          return (
            <li key={e.at} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {new Date(e.at).toLocaleDateString("he-IL")} · {EXAM_LEVELS[e.level].short}
              </span>
              <span className="flex items-center gap-2 text-slate-600 tabular-nums dark:text-slate-400">
                {pct !== null && <span className={cn("font-bold", pct >= PASS_MARK ? "text-emerald-700 dark:text-emerald-300" : "")}>{pct}%</span>}
                נענו {e.answered}/{e.total} · {clock(e.seconds)}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
