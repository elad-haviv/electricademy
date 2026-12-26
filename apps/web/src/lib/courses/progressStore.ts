import "server-only";
import { createHmac } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { courseProgress, getDb } from "@electricademy/db";
import { giveXp } from "../xpStore";
import { sanitizeState, saveDecision, type CourseState, type SaveDecision } from "./progress";

const row = (userId: string, course: string) => and(eq(courseProgress.userId, userId), eq(courseProgress.course, course));

/**
 * An opaque tag of the account, for the copy of the progress a browser keeps: a copy that carries another
 * account's tag (two people, one computer) is never merged into this one. Says nothing about the user.
 */
export function ownerTag(userId: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`course-progress-owner:${userId}`).digest("hex").slice(0, 16);
}

/** The learner's stored progress in a course, or null when they have not started (or the row is unreadable). */
export async function loadProgress(userId: string, course: string): Promise<CourseState | null> {
  const [found] = await getDb().select({ state: courseProgress.state }).from(courseProgress).where(row(userId, course));
  return found ? sanitizeState(found.state) : null;
}

/**
 * Merges a copy from a browser into the stored one (or replaces it, on a reset) and stores the result.
 * The row is locked while this happens, so a phone and a computer saving in the same second are merged
 * one after the other instead of the later write dropping the earlier one.
 */
export async function saveProgress(userId: string, course: string, incoming: CourseState, replace: boolean): Promise<SaveDecision> {
  return getDb().transaction(async (tx) => {
    // a placeholder that is not a state, so there is always a row to lock
    await tx.insert(courseProgress).values({ userId, course, state: {} }).onConflictDoNothing();
    const [found] = await tx.select({ state: courseProgress.state }).from(courseProgress).where(row(userId, course)).for("update");
    const decision = saveDecision(found ? sanitizeState(found.state) : null, incoming, replace);
    await tx
      .update(courseProgress)
      .set({ state: decision.state as unknown as Record<string, unknown>, updatedAt: new Date() })
      .where(row(userId, course));
    if (decision.state.final) await giveXp(tx, { userId, kind: "exam", ref: `course:${course}` });
    return decision;
  });
}
