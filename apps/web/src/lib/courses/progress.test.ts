import { describe, expect, it } from "vitest";
import { emptyState, mergeStates, sanitizeState, saveDecision, stableJson, summarize, type CourseOutline, type CourseState } from "./progress";

const NOW = 1_798_000_000_000;
const state = (over: Partial<CourseState> = {}): CourseState => ({ ...emptyState(NOW - 1000), ...over });
const outline: CourseOutline = {
  chapters: [
    { id: 1, title: "ראשון", segments: 2, practices: 1 },
    { id: 2, title: "שני", segments: 2, practices: 1 },
  ],
};

describe("sanitizeState", () => {
  it("keeps a state the course app wrote, as it is", () => {
    const written = {
      v: 1,
      seen: { "1.1": 4, "1.2": 1 },
      segDone: { "1.1": NOW - 500 },
      last: { ch: 1, seg: 1, scr: 0, t: NOW - 400 },
      quiz: { "1": { best: 90, attempts: 2, last: 70, at: NOW - 300, missed: ["1-q03", "1-q07"] } },
      practice: { "1-0": NOW - 200 },
      cards: { "1-c01": { box: 2, due: 20_800, seen: 3 } },
      newToday: { d: "2026-12-24", n: 4 },
      final: { best: 75, attempts: 1, last: 75, at: NOW - 100 },
      diag: { at: NOW - 900, right: 6 },
      name: "דנה לוי",
      started: NOW - 5000,
    };
    expect(sanitizeState(written, NOW)).toEqual({ ...written, epoch: 0 });
  });

  it("is not a state without the version mark", () => {
    for (const bad of [null, 3, "x", [], {}, { v: 2 }]) expect(sanitizeState(bad, NOW)).toBeNull();
  });

  it("drops what it does not know and what is malformed, and keeps the rest", () => {
    const s = sanitizeState(
      {
        v: 1,
        owner: "abc",
        __proto__: { x: 1 },
        seen: { "1.1": "many", "1.2": 3, "../x": 2, "1.3": -4 },
        segDone: { "1.1": NOW + 10 * 86_400_000, "1.2": NOW - 5, nope: NOW },
        last: { ch: 1, seg: "x" },
        quiz: { "1": { best: 250, attempts: 1.7, missed: ["ok-1", "<script>", 5] }, "2": "passed", x: { best: 10 } },
        practice: [1, 2],
        cards: { "1-c01": { box: 1, due: 5 }, "1-c02": { box: 1, due: 5, seen: 2 } },
        newToday: { d: "tomorrow", n: 3 },
        final: { attempts: 2 },
        diag: "yes",
        name: "  שם\u0000 ארוך " + "x".repeat(200),
        started: "then",
      },
      NOW,
    )!;
    expect(s.seen).toEqual({ "1.2": 3 });
    // a clock that is days ahead is pulled back to tomorrow at most
    expect(s.segDone).toEqual({ "1.1": NOW + 86_400_000, "1.2": NOW - 5 });
    expect(s.last).toBeNull();
    expect(s.quiz).toEqual({ "1": { best: 100, attempts: 1, missed: ["ok-1"] } });
    expect(s.practice).toEqual({});
    expect(s.cards).toEqual({ "1-c02": { box: 1, due: 5, seen: 2 } });
    expect(s.newToday).toEqual({ d: "", n: 0 });
    expect(s.final).toBeNull();
    expect(s.diag).toBeNull();
    expect(s.name.length).toBe(80);
    expect(s.name.startsWith("שם  ארוך")).toBe(true);
    expect(s.started).toBe(NOW);
    expect("owner" in s).toBe(false);
  });

  it("caps the number of entries, so a state cannot grow without end", () => {
    const cards = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`c${i}`, { box: 0, due: 1, seen: 1 }]));
    expect(Object.keys(sanitizeState({ v: 1, cards }, NOW)!.cards).length).toBe(3000);
  });
});

describe("mergeStates", () => {
  const phone = state({
    seen: { "1.1": 5, "1.2": 2 },
    segDone: { "1.1": NOW - 900 },
    last: { ch: 1, seg: 1, scr: 1, t: NOW - 800 },
    quiz: { "1": { best: 60, attempts: 1, last: 60, at: NOW - 700, missed: ["1-q01"] } },
    cards: { "1-c01": { box: 1, due: 20_801, seen: 1 }, "1-c02": { box: 3, due: 20_810, seen: 4 } },
    newToday: { d: "2026-12-24", n: 3 },
    name: "דנה",
    started: NOW - 9000,
  });
  const computer = state({
    seen: { "1.1": 3, "2.1": 4 },
    segDone: { "1.1": NOW - 600, "2.1": NOW - 500 },
    last: { ch: 2, seg: 1, scr: 0, t: NOW - 400 },
    quiz: { "1": { best: 90, attempts: 2, last: 40, at: NOW - 300, missed: ["1-q02", "1-q05"] }, "2": { best: 85, attempts: 1, last: 85, at: NOW - 200 } },
    practice: { "2-0": NOW - 450 },
    cards: { "1-c01": { box: 2, due: 20_805, seen: 2 }, "1-c02": { box: 1, due: 20_802, seen: 1 } },
    newToday: { d: "2026-12-24", n: 5 },
    final: { best: 80, attempts: 1, last: 80, at: NOW - 100 },
    started: NOW - 4000,
  });

  it("keeps what each device did", () => {
    const m = mergeStates(phone, computer);
    expect(m.seen).toEqual({ "1.1": 5, "1.2": 2, "2.1": 4 });
    expect(m.segDone).toEqual({ "1.1": NOW - 900, "2.1": NOW - 500 });
    expect(m.practice).toEqual({ "2-0": NOW - 450 });
    // best score ever, with the details of the latest attempt
    expect(m.quiz["1"]).toEqual({ best: 90, attempts: 2, last: 40, at: NOW - 300, missed: ["1-q02", "1-q05"] });
    expect(m.quiz["2"]?.best).toBe(85);
    // each flashcard follows the device that graded it more often
    expect(m.cards).toEqual({ "1-c01": { box: 2, due: 20_805, seen: 2 }, "1-c02": { box: 3, due: 20_810, seen: 4 } });
    expect(m.newToday).toEqual({ d: "2026-12-24", n: 5 });
    expect(m.last?.ch).toBe(2);
    expect(m.final?.best).toBe(80);
    expect(m.name).toBe("דנה");
    expect(m.started).toBe(NOW - 9000);
  });

  it("gives the same progress whichever device saves first", () => {
    const a = mergeStates(phone, computer);
    const b = mergeStates(computer, phone);
    expect(stableJson({ ...a, name: "" })).toBe(stableJson({ ...b, name: "" }));
  });

  it("changes nothing when the same copy arrives again", () => {
    const once = mergeStates(phone, computer);
    expect(stableJson(mergeStates(once, computer))).toBe(stableJson(once));
    expect(stableJson(mergeStates(once, phone))).toBe(stableJson(once));
    expect(stableJson(mergeStates(once, once))).toBe(stableJson(once));
  });

  it("starts a new day's flashcard count from the later day", () => {
    const m = mergeStates(state({ newToday: { d: "2026-12-9", n: 9 } }), state({ newToday: { d: "2026-12-10", n: 1 } }));
    expect(m.newToday).toEqual({ d: "2026-12-10", n: 1 });
  });
});

describe("saveDecision", () => {
  const stored = state({ epoch: 2, segDone: { "1.1": NOW - 900 } });

  it("stores a first save as it is", () => {
    const d = saveDecision(null, state({ segDone: { "1.1": NOW } }), false);
    expect(d).toMatchObject({ stale: false, changed: false });
    expect(d.state.segDone).toEqual({ "1.1": NOW });
  });

  it("merges a save and says whether the account knew more", () => {
    const same = saveDecision(stored, stored, false);
    expect(same).toMatchObject({ stale: false, changed: false });
    const more = saveDecision(stored, state({ epoch: 2, started: stored.started, segDone: { "1.2": NOW - 100 } }), false);
    expect(more).toMatchObject({ stale: false, changed: true });
    expect(more.state.segDone).toEqual({ "1.1": NOW - 900, "1.2": NOW - 100 });
    expect(more.state.epoch).toBe(2);
  });

  it("a reset wins over everything and starts a new epoch", () => {
    const d = saveDecision(stored, emptyState(NOW), true);
    expect(d.state.epoch).toBe(3);
    expect(d.state.segDone).toEqual({});
    expect(d.changed).toBe(true);
  });

  it("drops a copy from before the reset instead of bringing the progress back", () => {
    const afterReset = saveDecision(stored, emptyState(NOW), true).state;
    const oldTab = state({ epoch: 2, segDone: { "1.1": NOW - 900, "1.2": NOW - 800 } });
    const d = saveDecision(afterReset, oldTab, false);
    expect(d.stale).toBe(true);
    expect(d.state).toEqual(afterReset);
  });
});

describe("summarize", () => {
  it("shows a course that was not started", () => {
    const s = summarize(null, outline);
    expect(s).toMatchObject({ completed: 0, percent: 0, started: false, finished: false, resume: null, finalBest: null });
    expect(s.chapters.map((c) => c.complete)).toEqual([false, false]);
  });

  it("counts a chapter as complete only with every segment read and the quiz passed", () => {
    const read = summarize(state({ segDone: { "1.1": 1, "1.2": 1 }, quiz: { "1": { best: 79, attempts: 1 } } }), outline);
    expect(read.chapters[0]).toMatchObject({ done: 2, segments: 2, quizBest: 79, complete: false, started: true });
    const passed = summarize(state({ segDone: { "1.1": 1, "1.2": 1 }, quiz: { "1": { best: 80, attempts: 2 } } }), outline);
    expect(passed.chapters[0]?.complete).toBe(true);
    expect(passed.completed).toBe(1);
    // 3 of the 6 steps: two segments and a quiz, out of two chapters
    expect(passed.percent).toBe(50);
  });

  it("sends the learner back to where they stopped", () => {
    const mid = summarize(state({ segDone: { "1.1": 1 }, last: { ch: 1, seg: 1, scr: 2, t: NOW } }), outline);
    expect(mid.resume).toEqual({ chapter: 1, title: "ראשון", hash: "#/ch/1/s/2/3" });
    // every segment read and only the quiz left: the chapter page, where the quiz is
    const quizLeft = summarize(state({ segDone: { "1.1": 1, "1.2": 1 }, last: { ch: 1, seg: 1, scr: 5, t: NOW } }), outline);
    expect(quizLeft.resume?.hash).toBe("#/ch/1");
    // the chapter they stopped in is complete: on to the next one
    const next = summarize(state({ segDone: { "1.1": 1, "1.2": 1 }, quiz: { "1": { best: 95, attempts: 1 } }, last: { ch: 1, seg: 1, scr: 5, t: NOW } }), outline);
    expect(next.resume).toEqual({ chapter: 2, title: "שני", hash: "#/ch/2" });
  });

  it("is finished with every chapter complete and the final exam passed", () => {
    const all = { segDone: { "1.1": 1, "1.2": 1, "2.1": 1, "2.2": 1 }, quiz: { "1": { best: 90, attempts: 1 }, "2": { best: 80, attempts: 1 } } };
    expect(summarize(state({ ...all, final: { best: 69, attempts: 1 } }), outline).finished).toBe(false);
    const done = summarize(state({ ...all, final: { best: 70, attempts: 2 } }), outline);
    expect(done).toMatchObject({ finished: true, percent: 100, completed: 2, resume: null });
    expect(summarize(state({ ...all, final: { best: 70, attempts: 2 } }), { ...outline, finalPass: 80 }).finished).toBe(false);
  });

  it("ignores progress in segments the course no longer has", () => {
    expect(summarize(state({ segDone: { "1.9": 1, "7.1": 1 } }), outline).percent).toBe(0);
  });
});
