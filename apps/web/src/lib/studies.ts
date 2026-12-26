/** What the personal area says about a track that the learner started. Pure; the reading is in ./studyStore. */

export interface PlanLesson {
  path: string;
  title: string;
  /** Written, and the learner may know of it. */
  ready: boolean;
  /** The learner's plan opens it. */
  open: boolean;
  /** An extension that the learner may leave out: it does not hold back the progress. */
  optional: boolean;
}

export interface TrackPlan {
  done: number;
  /** Out of what is written. Lessons that are still "coming soon" cannot be finished, so they are not counted. */
  total: number;
  next: { path: string; title: string } | null;
  /** There are lessons to go on to, and all of them need Pro. */
  locked: boolean;
  /** More lessons are to be written. */
  more: boolean;
}

/** null when nothing in the track was done. `lastDone`: the lesson that was finished last. */
export function planTrack(lessons: readonly PlanLesson[], done: ReadonlySet<string>, lastDone?: string): TrackPlan | null {
  if (!lessons.some((l) => done.has(l.path))) return null;
  const counted = lessons.filter((l) => !l.optional && (l.ready || done.has(l.path)));
  // on from the last one, and only then back to what was skipped
  const at = lessons.findIndex((l) => l.path === lastDone) + 1;
  const left = [...lessons.slice(at), ...lessons.slice(0, at)].filter((l) => l.ready && !done.has(l.path));
  const next = left.find((l) => l.open && !l.optional) ?? left.find((l) => l.open);
  return {
    done: counted.filter((l) => done.has(l.path)).length,
    total: counted.length,
    next: next ? { path: next.path, title: next.title } : null,
    locked: !next && left.length > 0,
    more: lessons.some((l) => !l.optional && !l.ready && !done.has(l.path)),
  };
}
