"use client";

import Link from "next/link";
import { Check, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { Button, cn } from "@electricademy/ui";
import { BOOKMARK_PRACTICE_MAX, EXAM_LEVELS, EXAM_TOPICS, type ExamLevel, type ExamTopic } from "@electricademy/content/license-exam";
import type { ClientKey, ClientQuestion } from "@/lib/licenseExam";
import { drawPractice, revealAnswer } from "@/lib/licenseExamActions";
import { Modal } from "@/components/Modal";
import { Night } from "@/components/Night";
import { PageHead } from "@/components/PageHead";
import { chip } from "@/components/categories/chip";
import { BookmarkButton } from "./BookmarkButton";
import { LimitNotice, type Notice } from "./LimitNotice";
import { AskAi } from "./AskAi";
import { ChoiceCards, ExamPlayer, MapCell, MapKey, showNotice, startButton } from "./ExamPlayer";
import { DiscussionLink, KeyNote, OptionList, QuestionMeta, QuestionStem, type OptionState } from "./Question";
import { useExamStorage } from "./storage";

const COUNTS = [10, 20, 50];

function shuffled<T>(xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function PracticeSession({
  topicCounts,
  initialTopics = [],
  initialSource,
  aiEnabled = false,
}: {
  topicCounts: Record<ExamLevel, Record<ExamTopic, number>>;
  initialTopics?: ExamTopic[];
  initialSource?: "topics" | "bookmarks";
  /** Show "התייעצות עם AI" (lib/askAi.ts is configured). */
  aiEnabled?: boolean;
}) {
  const store = useExamStorage();
  // defaults to the licence level the learner chose last time (stored in this browser)
  const [chosenLevel, setLevel] = useState<ExamLevel | null>(null);
  const level = chosenLevel ?? store.level ?? "technician";
  const [topics, setTopics] = useState<ExamTopic[]>(initialTopics);
  const [count, setCount] = useState(20);
  const [source, setSource] = useState<"topics" | "bookmarks">(initialSource ?? "topics");
  /** The question whose AI chat is open (opened from the ✨ next to the answer). */
  const [aiFor, setAiFor] = useState<number | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [error, setError] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  // answers arrive one at a time, when the learner picks (revealAnswer); null = the bank has none
  const [keys, setKeys] = useState<Record<number, ClientKey | null>>({});
  const [revealError, setRevealError] = useState<Record<number, Notice>>({});
  /** The phone's map of the round, and the question before leaving it. */
  const [dialog, setDialog] = useState<"map" | "exit" | null>(null);
  const [navAnnounce, setNavAnnounce] = useState("");
  const noteRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLButtonElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [dayLimit, setDayLimit] = useState<Notice | null>(null);

  const available =
    source === "bookmarks"
      ? Math.min(store.bookmarks.length, BOOKMARK_PRACTICE_MAX)
      : (topics.length ? topics : (Object.keys(EXAM_TOPICS) as ExamTopic[])).reduce((s, t) => s + topicCounts[level][t], 0);

  const start = () => {
    setError(null);
    store.setLevel(level);
    startTransition(async () => {
      try {
        const drawn = await drawPractice(
          source === "bookmarks"
            ? { level, topics: [], count: 1, numbers: shuffled(store.bookmarks).slice(0, BOOKMARK_PRACTICE_MAX) }
            : { level, topics, count },
        );
        if (!drawn.ok) {
          setError(drawn);
          showNotice();
          return;
        }
        if (drawn.questions.length === 0) {
          setError({ message: "אין שאלות שמתאימות לבחירה הזו." });
          return;
        }
        setQuestions(drawn.questions);
        setIndex(0);
        setNavAnnounce("");
        setPicks({});
        setKeys({});
        setRevealError({});
        window.scrollTo({ top: 0 });
      } catch {
        setError({ message: "לא הצלחנו לטעון שאלות. נסו שוב." });
        showNotice();
      }
    });
  };

  const head = (
    <>
      <Night />
      <PageHead
        className="mb-8"
        scene="lv"
        crumbs={<Link href="/license-exam">סימולטור בחינות רישוי</Link>}
        title="תרגול לפי נושא"
        subtitle="שאלה אחר שאלה, עם התשובה וההסבר מיד אחרי שבוחרים. בלי שעון."
      />
    </>
  );

  if (!questions) {
    return (
      <>
        {head}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
          <div className="space-y-8">
            <div className="flex flex-wrap gap-2" role="group" aria-label="מקור השאלות">
              {(
                [
                  ["topics", "לפי נושא"],
                  ["bookmarks", `השאלות ששמרתי (${store.bookmarks.length})`],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)} className={chip(source === id)}>
                  {label}
                </button>
              ))}
            </div>

            {source === "topics" ? (
              <>
                <ChoiceCards
                  name="level"
                  legend="רישיון"
                  className="sm:grid-cols-3"
                  value={level}
                  onChange={setLevel}
                  options={(Object.keys(EXAM_LEVELS) as ExamLevel[]).map((l) => ({ value: l, title: EXAM_LEVELS[l].title }))}
                />
                <fieldset>
                  <legend className="text-xl font-black">נושאים</legend>
                  <p className="mt-1 mb-3 text-slate-300">בלי בחירה: כל הנושאים. הסיווג אוטומטי, לפי מילות מפתח בשאלה.</p>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {(Object.keys(EXAM_TOPICS) as ExamTopic[])
                      .filter((t) => topicCounts[level][t] > 0)
                      .map((t) => {
                        const on = topics.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setTopics((cur) => (on ? cur.filter((x) => x !== t) : [...cur, t]))}
                            className={cn("flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 text-start transition", on ? "bg-[#1b3a86] picked [--picked:var(--color-brand-400)]" : "bg-slate-900 hover:bg-slate-800")}
                          >
                            <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded", on ? "bg-brand-400 text-slate-950" : "bg-slate-700")}>
                              {on && <Check className="size-4" strokeWidth={3} />}
                            </span>
                            <span className="min-w-0 flex-1 font-semibold">{EXAM_TOPICS[t].title}</span>
                            <span className="text-sm text-slate-300 tabular-nums">{topicCounts[level][t]}</span>
                          </button>
                        );
                      })}
                  </div>
                </fieldset>
              </>
            ) : (
              <p className="max-w-2xl text-lg text-slate-300">
                {store.bookmarks.length
                  ? store.bookmarks.length > BOOKMARK_PRACTICE_MAX
                    ? `${BOOKMARK_PRACTICE_MAX} שאלות באקראי מתוך ${store.bookmarks.length} ששמרתם לחזרה (בכפתור ☆).`
                    : "כל השאלות ששמרתם לחזרה (בכפתור ☆), בסדר אקראי."
                  : "עוד לא שמרתם שאלות. לחצו על ☆ ליד שאלה בעיון במאגר או בסיכום בחינה."}
              </p>
            )}
          </div>

          <section aria-labelledby="practice-round" className="rounded-2xl bg-slate-900 p-6 lg:sticky lg:top-24">
            <h2 id="practice-round" className="text-xl font-black">
              הסבב שלכם
            </h2>
            <p className="mt-2 text-slate-300">
              {source === "bookmarks" ? "שאלות ששמרתם" : topics.length === 0 ? "כל הנושאים" : topics.length === 1 ? EXAM_TOPICS[topics[0]!].title : `${topics.length} נושאים`} · <span className="tabular-nums">{available} שאלות זמינות</span>
            </p>
            {source === "topics" && (
              <fieldset className="mt-5">
                <legend className="mb-2 font-bold">כמה שאלות?</legend>
                <div className="grid grid-cols-3 gap-2">
                  {COUNTS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={count === c}
                      onClick={() => setCount(c)}
                      className={cn("min-h-11 rounded-xl font-bold tabular-nums", count === c ? "bg-brand-400 text-slate-950" : "bg-slate-800 hover:bg-slate-700")}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <Button variant="spark" onClick={start} disabled={pending || available === 0} className={startButton}>
              {pending ? "טוענים…" : "התחלת תרגול"}
            </Button>
            <div id="start-notice">
              <LimitNotice notice={error} className="mt-4" />
            </div>
          </section>
        </div>
      </>
    );
  }

  const right = questions.filter((x) => keys[x.n] && picks[x.n] === keys[x.n]!.answer).length;
  const wrong = questions.filter((x) => keys[x.n] && picks[x.n] && picks[x.n] !== keys[x.n]!.answer).length;
  const answeredCount = Object.keys(picks).length;
  const go = (i: number) => {
    setIndex(i);
    setDialog(null);
    if (i < questions.length) setNavAnnounce(`שאלה ${i + 1} מתוך ${questions.length}`);
    topRef.current?.scrollIntoView({ block: "start" });
  };

  const q = questions[index];
  if (!q) {
    return (
      <>
        {head}
        <section className="max-w-3xl space-y-5">
          <h2 className="text-3xl font-black">סיימתם את הסבב</h2>
          <p className="text-lg">
            עניתם על {answeredCount} מתוך {questions.length} שאלות
            {right + wrong > 0 && `; ${right} נכונות מתוך ${right + wrong} שנבדקו`}.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="spark" className="min-h-12 px-6" onClick={start} disabled={pending}>
              סבב נוסף
            </Button>
            {answeredCount < questions.length && (
              <Button variant="secondary" className="min-h-12 px-5" onClick={() => setIndex(questions.findIndex((x) => !picks[x.n]))}>
                לשאלות שדילגתם
              </Button>
            )}
            <Button variant="secondary" className="min-h-12 px-5" onClick={() => setQuestions(null)}>
              שינוי בחירה
            </Button>
          </div>
          <LimitNotice notice={error} />
        </section>
      </>
    );
  }

  const picked = picks[q.n] ?? null;
  const key = keys[q.n];
  const stateOf = (c: number): OptionState => {
    if (picked === null) return "idle";
    if (key) return c === key.answer ? "correct" : c === picked ? "wrong" : "dim";
    return c === picked ? "selected" : "dim";
  };

  const reveal = async (n: number) => {
    setRevealError((e) => {
      const rest = { ...e };
      delete rest[n];
      return rest;
    });
    try {
      const r = await revealAnswer(n);
      if (r.ok) setKeys((k) => ({ ...k, [n]: r.key }));
      else {
        setRevealError((e) => ({ ...e, [n]: r }));
        if (r.retry === "day") setDayLimit(r);
      }
    } catch {
      setRevealError((e) => ({ ...e, [n]: { message: "לא הצלחנו להביא את התשובה. בדקו את החיבור ונסו שוב." } }));
    }
  };

  const pick = (c: number) => {
    setPicks((p) => ({ ...p, [q.n]: c }));
    if (!q.keyed || keys[q.n] !== undefined) return;
    // once today's answers are used up, say so without asking the server again for every question
    if (dayLimit) setRevealError((e) => ({ ...e, [q.n]: dayLimit }));
    else void reveal(q.n);
  };

  const shownKey = keys[q.n];
  const verdict =
    picked === null
      ? ""
      : shownKey
        ? picked === shownKey.answer
          ? "נכון!"
          : `לא נכון. התשובה הנכונה: ${shownKey.answer}`
        : q.keyed
          ? ""
          : "לשאלה הזו אין מפתח תשובות";
  const next = (
    <Button onClick={() => go(answeredCount === questions.length ? questions.length : index + 1)} variant={picked === null ? "secondary" : "spark"} className="min-h-12 px-6">
      {picked === null ? "דילוג ←" : index === questions.length - 1 || answeredCount === questions.length ? "לסיכום" : "השאלה הבאה ←"}
    </Button>
  );
  const back = (
    <Button variant="secondary" className="min-h-12 px-5" onClick={() => go(index - 1)} disabled={index === 0}>
      → הקודמת
    </Button>
  );
  const map = (
    <>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((x, i) => {
                const k = keys[x.n];
                const look = !picks[x.n] ? "empty" : !k ? "answered" : picks[x.n] === k.answer ? "right" : "wrong";
                return (
                  <MapCell
                    key={x.n}
                    i={i}
                    current={i === index}
                    look={look}
                    mark={look === "right" ? <Check strokeWidth={3} /> : look === "wrong" ? <X strokeWidth={3} /> : undefined}
                    label={`שאלה ${i + 1}, ${{ empty: "ללא תשובה", answered: "נענתה", right: "נכונה", wrong: "שגויה" }[look]}`}
                    onClick={() => go(i)}
                  />
                );
              })}
            </div>
            <MapKey
              items={[
                { look: "bg-emerald-400", name: "נכונה" },
                { look: "bg-rose-400", name: "שגויה" },
                { look: "bg-slate-600", name: "ללא תשובה" },
              ]}
            />
    </>
  );
  return (
    <>
      <h1 className="sr-only">תרגול לפי נושא</h1>
      {/* announces the result of a pick; the explanation below is read on demand */}
      <p className="sr-only" aria-live="polite">
        {navAnnounce}
      </p>
      <p key={q.n} className="sr-only" aria-live="polite">
        {verdict}
      </p>
      <ExamPlayer
        topRef={topRef}
        onExit={() => (answeredCount ? setDialog("exit") : setQuestions(null))}
        exitLabel="יציאה מהתרגול"
        title={`שאלה ${index + 1} מתוך ${questions.length}`}
        status={
          right + wrong > 0 && (
            <p className="px-2 font-bold tabular-nums">
              {right} נכונות מתוך {right + wrong}
            </p>
          )
        }
        share={answeredCount / questions.length}
        shareLabel="שאלות שנענו"
        panelLabel="השאלות בסבב"
        panel={
          <>
            <p className="text-lg font-black">התרגול שלכם</p>
            {map}
            {answeredCount > 0 && (
              <Button variant="secondary" className="mt-auto min-h-11" onClick={() => go(questions.length)}>
                סיום וסיכום
              </Button>
            )}
          </>
        }
        bottom={
          <>
            {verdict && (
              // the explanation may be below the fold
              <button type="button" onClick={() => noteRef.current?.scrollIntoView({ block: "start" })} className="flex min-h-11 w-full items-center gap-2 border-b border-slate-800 px-4 text-start font-bold">
                {shownKey && (picked === shownKey.answer ? <Check className="size-5 text-emerald-400" strokeWidth={3} aria-hidden /> : <X className="size-5 text-rose-400" strokeWidth={3} aria-hidden />)}
                <span className="flex-1">{verdict}</span>
                <span className="text-brand-300 underline">להסבר</span>
              </button>
            )}
            <div className="grid h-16 grid-cols-[auto_1fr_auto] items-center gap-2 px-3">
              {back}
              <Button ref={mapRef} variant="ghost" className="px-1!" onClick={() => setDialog("map")} aria-haspopup="dialog">
                מפה
              </Button>
              {next}
            </div>
          </>
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <QuestionMeta q={q} number={index + 1} />
          <BookmarkButton n={q.n} />
        </div>
        <QuestionStem q={q} />
        <OptionList q={q} stateOf={stateOf} onPick={pick} disabled={picked !== null} />
        {picked !== null && (
          <div ref={noteRef} className="scroll-mt-20 space-y-6">
            {q.keyed && key === undefined && !revealError[q.n] ? (
              <p role="status" className="animate-pulse rounded-xl bg-white p-4 text-slate-600 dark:bg-slate-900 dark:text-slate-400 shadow-plate">
                בודקים את התשובה…
              </p>
            ) : revealError[q.n] ? (
              <div className="space-y-2">
                <LimitNotice notice={revealError[q.n]!} />
                {revealError[q.n]!.retry !== "day" && (
                  <Button variant="secondary" onClick={() => reveal(q.n)}>
                    לבדוק שוב
                  </Button>
                )}
              </div>
            ) : (
              <KeyNote k={key} picked={picked} ai={aiEnabled ? { onAsk: () => setAiFor((cur) => (cur === q.n ? null : q.n)), open: aiFor === q.n } : undefined} />
            )}
            {aiEnabled && aiFor === q.n && <AskAi key={q.n} n={q.n} onClose={() => setAiFor(null)} />}
            <DiscussionLink n={q.n} />
          </div>
        )}
        <div className="hidden justify-between gap-2 border-t border-slate-200 pt-6 lg:flex dark:border-slate-800">
          {back}
          {next}
        </div>
      </ExamPlayer>

      {dialog === "map" && (
        <Modal variant="sheet" title="השאלות בסבב" onClose={() => setDialog(null)} returnFocus={mapRef} className="night max-h-[85dvh]">
          <div className="space-y-4 overflow-y-auto px-5 py-2">{map}</div>
          <div className="p-4">
            <Button variant="secondary" className="min-h-11 w-full" onClick={() => go(questions.length)}>
              סיום וסיכום
            </Button>
          </div>
        </Modal>
      )}
      {dialog === "exit" && (
        <Modal title="לסיים את התרגול?" onClose={() => setDialog(null)}>
          <div className="space-y-4 px-5 pb-5">
            <p>
              עניתם על {answeredCount} מתוך {questions.length} שאלות.
            </p>
            <div className="flex gap-2">
              <Button onClick={() => setDialog(null)} data-autofocus>
                חזרה לתרגול
              </Button>
              <Button variant="secondary" onClick={() => go(questions.length)}>
                סיום וסיכום
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
