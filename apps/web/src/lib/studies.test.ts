import { describe, expect, it } from "vitest";
import { planTrack, type PlanLesson } from "./studies";

const lesson = (path: string, over: Partial<PlanLesson> = {}): PlanLesson => ({ path, title: path, ready: true, open: true, optional: false, ...over });
const soon = { ready: false };

describe("planTrack", () => {
  it("is null for a track that was not started", () => {
    expect(planTrack([lesson("a")], new Set(["another-track"]))).toBeNull();
  });

  it("counts only what is written, and says that more is coming", () => {
    expect(planTrack([lesson("a"), lesson("b"), lesson("c", soon)], new Set(["a"]), "a")).toEqual({ done: 1, total: 2, next: { path: "b", title: "b" }, locked: false, more: true });
  });

  it("goes on from the last lesson, and then back to what was skipped", () => {
    const track = ["a", "b", "c", "d"].map((p) => lesson(p));
    expect(planTrack(track, new Set(["c"]), "c")?.next?.path).toBe("d");
    expect(planTrack(track, new Set(["c", "d"]), "d")?.next?.path).toBe("a");
  });

  it("never sends to a lesson that is not written or not open", () => {
    const track = [lesson("a"), lesson("b", soon), lesson("c", { open: false })];
    expect(planTrack(track, new Set(["a"]), "a")).toMatchObject({ next: null, locked: true });
    expect(planTrack(track.slice(0, 2), new Set(["a"]), "a")).toMatchObject({ done: 1, total: 1, next: null, locked: false, more: true });
  });

  it("does not hold the progress back for extensions, and still offers them at the end", () => {
    const track = [lesson("a"), lesson("ext", { optional: true }), lesson("b")];
    expect(planTrack(track, new Set(["a"]), "a")).toMatchObject({ done: 1, total: 2, next: { path: "b" } });
    expect(planTrack(track, new Set(["a", "b"]), "b")).toMatchObject({ done: 2, total: 2, next: { path: "ext" } });
  });

  it("keeps a finished lesson that was held back since", () => {
    expect(planTrack([lesson("a", soon), lesson("b")], new Set(["a"]), "a")).toMatchObject({ done: 1, total: 2, more: false });
  });
});
