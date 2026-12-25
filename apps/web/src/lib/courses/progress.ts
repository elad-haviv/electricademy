/**
 * A learner's progress in a course app, as the app itself keeps it (the state object in its js/core.js),
 * and what the site does with it: check a copy that arrives from a browser, merge the copies of two devices,
 * and sum it up for the course page and the dashboard. Pure: no database and no request here.
 *
 * Two devices never overwrite one another. Every save is merged into the stored copy, field by field,
 * so reading a segment on the phone and passing a quiz on the computer both survive. The exception is a
 * reset: it raises `epoch`, and a copy that still carries an older epoch (a tab left open on the other
 * device) is dropped instead of bringing the deleted progress back.
 */

export interface QuizRecord {
  best: number;
  attempts: number;
  last?: number;
  at?: number;
  /** Ids of the questions missed in the latest attempt. */
  missed?: string[];
}

export interface CardRecord {
  /** Leitner box. */
  box: number;
  /** Day number (days since 1970, local) on which the card comes up again. */
  due: number;
  /** How many times the card was graded. */
  seen: number;
}

export interface CourseState {
  v: 1;
  /** Number of resets so far. Owned by the server. */
  epoch: number;
  /** "<chapter>.<segment>" → how many of the segment's screens were opened. */
  seen: Record<string, number>;
  /** "<chapter>.<segment>" → when the segment was finished. */
  segDone: Record<string, number>;
  /** Where the learner stopped (segment and screen count from 0). */
  last: { ch: number; seg: number; scr: number; t: number } | null;
  /** chapter → quiz record. */
  quiz: Record<string, QuizRecord>;
  /** "<chapter>-<index>" → when the practice was finished. */
  practice: Record<string, number>;
  cards: Record<string, CardRecord>;
  /** New flashcards met today, so the daily dose holds across devices. */
  newToday: { d: string; n: number };
  final: { best: number; attempts: number; last?: number; at?: number } | null;
  diag: { at: number; right: number } | null;
  /** The name the learner typed for the completion record. */
  name: string;
  started: number;
}

/** The outline of a course, as far as progress needs it (lib/courses/<slug>.json). */
export interface CourseOutline {
  /** Passing score of the final exam; FINAL_PASS when left out. */
  finalPass?: number;
  chapters: readonly { id: number; title: string; segments: number; practices: number }[];
}

/** A quiz is passed, and the final exam with it, at these scores, unless the course says otherwise (`finalPass`). */
export const QUIZ_PASS = 80;
export const FINAL_PASS = 70;

/** Largest state the API accepts, in bytes of JSON. A full course is about 40 KB. */
export const MAX_STATE_BYTES = 256 * 1024;

const LIMITS = { segments: 600, quizzes: 100, practices: 400, cards: 3000, missed: 100 };
const SEG_KEY = /^\d{1,3}\.\d{1,2}$/;
const CHAPTER_KEY = /^\d{1,3}$/;
const PRACTICE_KEY = /^\d{1,3}-\d{1,2}$/;
const ITEM_ID = /^[a-z0-9][a-z0-9._-]{0,31}$/i;
const DAY = /^\d{4}-\d{1,2}-\d{1,2}$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A whole number in the range, or null. */
function int(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min ? Math.min(Math.floor(v), max) : null;
}

/** A moment (ms since 1970) that is not in the future, so a wrong clock cannot win every "latest" forever. */
function moment(v: unknown, now: number): number | null {
  return int(v, 1, now + 86_400_000);
}

function mapOf<T>(input: unknown, key: RegExp, limit: number, value: (v: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(input)) return out;
  let n = 0;
  for (const k of Object.keys(input).sort()) {
    if (!key.test(k)) continue;
    const v = value(input[k]);
    if (v === null) continue;
    out[k] = v;
    if (++n >= limit) break;
  }
  return out;
}

export function emptyState(now = Date.now()): CourseState {
  return { v: 1, epoch: 0, seen: {}, segDone: {}, last: null, quiz: {}, practice: {}, cards: {}, newToday: { d: "", n: 0 }, final: null, diag: null, name: "", started: now };
}

/**
 * The state a browser sent, with everything unknown or malformed left out. Never throws on bad input:
 * what cannot be read is dropped, so an older or newer course app still syncs what both sides understand.
 * Returns null only when the input is not a state at all.
 */
export function sanitizeState(input: unknown, now = Date.now()): CourseState | null {
  if (!isObject(input) || input.v !== 1) return null;
  const score = (v: unknown) => int(v, 0, 100);
  const last = isObject(input.last) ? { ch: int(input.last.ch, 1, 999), seg: int(input.last.seg, 0, 99), scr: int(input.last.scr, 0, 99), t: moment(input.last.t, now) } : null;
  const final = isObject(input.final) ? { best: score(input.final.best), attempts: int(input.final.attempts, 0, 9999), last: score(input.final.last), at: moment(input.final.at, now) } : null;
  const diag = isObject(input.diag) ? { at: moment(input.diag.at, now), right: int(input.diag.right, 0, 999) } : null;
  const today = isObject(input.newToday) && typeof input.newToday.d === "string" && DAY.test(input.newToday.d) ? { d: input.newToday.d, n: int(input.newToday.n, 0, 999) ?? 0 } : { d: "", n: 0 };
  return {
    v: 1,
    epoch: int(input.epoch, 0, 1_000_000) ?? 0,
    seen: mapOf(input.seen, SEG_KEY, LIMITS.segments, (v) => int(v, 1, 99)),
    segDone: mapOf(input.segDone, SEG_KEY, LIMITS.segments, (v) => moment(v, now)),
    last: last && last.ch !== null && last.seg !== null && last.scr !== null && last.t !== null ? { ch: last.ch, seg: last.seg, scr: last.scr, t: last.t } : null,
    quiz: mapOf(input.quiz, CHAPTER_KEY, LIMITS.quizzes, (v): QuizRecord | null => {
      if (!isObject(v)) return null;
      const lastScore = score(v.last);
      const at = moment(v.at, now);
      const missed = Array.isArray(v.missed) ? v.missed.filter((m): m is string => typeof m === "string" && ITEM_ID.test(m)).slice(0, LIMITS.missed) : null;
      return { best: score(v.best) ?? 0, attempts: int(v.attempts, 0, 9999) ?? 0, ...(lastScore !== null ? { last: lastScore } : {}), ...(at !== null ? { at } : {}), ...(missed ? { missed } : {}) };
    }),
    practice: mapOf(input.practice, PRACTICE_KEY, LIMITS.practices, (v) => moment(v, now)),
    cards: mapOf(input.cards, ITEM_ID, LIMITS.cards, (v): CardRecord | null => {
      if (!isObject(v)) return null;
      const box = int(v.box, 0, 20);
      const due = int(v.due, 0, 200_000);
      const seen = int(v.seen, 0, 100_000);
      return box === null || due === null || seen === null ? null : { box, due, seen };
    }),
    newToday: today,
    final: final && final.best !== null ? { best: final.best, attempts: final.attempts ?? 0, ...(final.last !== null ? { last: final.last } : {}), ...(final.at !== null ? { at: final.at } : {}) } : null,
    diag: diag && diag.at !== null && diag.right !== null ? { at: diag.at, right: diag.right } : null,
    name: typeof input.name === "string" ? input.name.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80) : "",
    started: moment(input.started, now) ?? now,
  };
}

const laterDay = (a: string, b: string) => {
  const num = (d: string) => d.split("-").reduce((n, part) => n * 100 + Number(part), 0);
  return num(a) - num(b);
};

/** Both maps together; where a key is in both, `pick` decides. */
function union<T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? pick(a[k] as T, v) : v;
  return out;
}

/**
 * The stored copy and an incoming one as a single state. Nothing either device recorded is lost:
 * finished segments and practices add up, scores keep the best, a flashcard follows the copy that
 * graded it more often, and "where I stopped" follows the later device. Applying the same copy twice
 * changes nothing. The epoch is the caller's business (see saveDecision).
 */
export function mergeStates(stored: CourseState, incoming: CourseState): CourseState {
  const latest = <T extends { at?: number }>(x: T, y: T) => ((y.at ?? 0) >= (x.at ?? 0) ? y : x);
  const day = laterDay(incoming.newToday.d, stored.newToday.d);
  return {
    v: 1,
    epoch: Math.max(stored.epoch, incoming.epoch),
    seen: union(stored.seen, incoming.seen, Math.max),
    segDone: union(stored.segDone, incoming.segDone, Math.min),
    last: !stored.last || (incoming.last && incoming.last.t >= stored.last.t) ? (incoming.last ?? stored.last) : stored.last,
    quiz: union(stored.quiz, incoming.quiz, (x, y) => {
      const { last, at, missed } = latest(x, y);
      return { best: Math.max(x.best, y.best), attempts: Math.max(x.attempts, y.attempts), ...(last !== undefined ? { last } : {}), ...(at !== undefined ? { at } : {}), ...(missed ? { missed } : {}) };
    }),
    practice: union(stored.practice, incoming.practice, Math.min),
    cards: union(stored.cards, incoming.cards, (x, y) => (y.seen !== x.seen ? (y.seen > x.seen ? y : x) : y.due >= x.due ? y : x)),
    newToday: day > 0 ? incoming.newToday : day < 0 ? stored.newToday : { d: stored.newToday.d, n: Math.max(stored.newToday.n, incoming.newToday.n) },
    final:
      stored.final && incoming.final
        ? (() => {
            const { last, at } = latest(stored.final, incoming.final);
            return { best: Math.max(stored.final.best, incoming.final.best), attempts: Math.max(stored.final.attempts, incoming.final.attempts), ...(last !== undefined ? { last } : {}), ...(at !== undefined ? { at } : {}) };
          })()
        : (incoming.final ?? stored.final),
    diag: stored.diag && incoming.diag ? (incoming.diag.at >= stored.diag.at ? incoming.diag : stored.diag) : (incoming.diag ?? stored.diag),
    name: incoming.name || stored.name,
    started: Math.min(stored.started, incoming.started),
  };
}

/** JSON with the keys in a fixed order, so two equal states give the same text. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export interface SaveDecision {
  /** What to store. */
  state: CourseState;
  /** The incoming copy was older than a reset and was dropped: the browser must take `state` as it is. */
  stale: boolean;
  /** `state` holds something the incoming copy did not (the other device was busy). */
  changed: boolean;
}

/** What a save does to the stored copy. `replace` is a reset: the incoming copy wins and starts a new epoch. */
export function saveDecision(stored: CourseState | null, incoming: CourseState, replace: boolean): SaveDecision {
  const epoch = stored?.epoch ?? 0;
  if (replace) return { state: { ...incoming, epoch: epoch + 1 }, stale: false, changed: true };
  if (!stored) return { state: { ...incoming, epoch }, stale: false, changed: incoming.epoch !== epoch };
  if (incoming.epoch < epoch) return { state: stored, stale: true, changed: true };
  const state = { ...mergeStates(stored, incoming), epoch };
  return { state, stale: false, changed: stableJson(state) !== stableJson(incoming) };
}

export interface ChapterProgress {
  id: number;
  title: string;
  /** Segments finished, out of `segments`. */
  done: number;
  segments: number;
  quizBest: number | null;
  started: boolean;
  /** Every segment read and the quiz passed: the same rule as in the course app. */
  complete: boolean;
}

export interface CourseSummary {
  chapters: ChapterProgress[];
  /** Chapters completed. */
  completed: number;
  /** Share of the course done, 0–100: segments read and quizzes passed, counted together. */
  percent: number;
  started: boolean;
  finalBest: number | null;
  /** Every chapter complete and the final exam passed. */
  finished: boolean;
  /** Where to go on: the place the learner stopped, as the course app's own route. */
  resume: { chapter: number; title: string; hash: string } | null;
}

/** What the course page and the dashboard show about a learner's progress. */
export function summarize(state: CourseState | null, outline: CourseOutline): CourseSummary {
  const s = state ?? emptyState(0);
  const chapters = outline.chapters.map((c): ChapterProgress => {
    let done = 0;
    for (let i = 1; i <= c.segments; i++) if (s.segDone[`${c.id}.${i}`]) done++;
    const quiz = s.quiz[String(c.id)];
    const passed = !!quiz && quiz.best >= QUIZ_PASS;
    return { id: c.id, title: c.title, done, segments: c.segments, quizBest: quiz ? quiz.best : null, started: done > 0 || !!quiz, complete: done === c.segments && passed };
  });
  const steps = chapters.reduce((n, c) => n + c.segments + 1, 0);
  const taken = chapters.reduce((n, c) => n + c.done + (c.quizBest !== null && c.quizBest >= QUIZ_PASS ? 1 : 0), 0);
  const completed = chapters.filter((c) => c.complete).length;
  const finalBest = s.final ? s.final.best : null;
  const at = s.last && chapters.find((c) => c.id === s.last!.ch);
  const next = chapters.find((c) => !c.complete);
  const started = chapters.some((c) => c.started) || !!s.diag || finalBest !== null;
  const goOn = at && !at.complete ? at : started ? next : undefined;
  return {
    chapters,
    completed,
    percent: steps ? Math.round((taken / steps) * 100) : 0,
    started,
    finalBest,
    finished: chapters.length > 0 && completed === chapters.length && finalBest !== null && finalBest >= (outline.finalPass ?? FINAL_PASS),
    resume: goOn
      ? {
          chapter: goOn.id,
          title: goOn.title,
          // back to the screen they stopped at, or to the chapter page when only its quiz is left
          hash: goOn === at && s.last && at.done < at.segments && s.last.seg < at.segments ? `#/ch/${at.id}/s/${s.last.seg + 1}/${s.last.scr + 1}` : `#/ch/${goOn.id}`,
        }
      : null,
  };
}
