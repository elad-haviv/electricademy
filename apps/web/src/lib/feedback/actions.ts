"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { contentFeedback, notifications } from "@electricademy/db";
import { CommunityError } from "@/lib/community/doc";
import { atomic, db } from "@/lib/community/tx";
import { notify } from "@/lib/community/write";
import { canManage, getSignedInUser, getViewMode } from "@/lib/session";
import { giveXp, takeBackXp } from "@/lib/xpStore";
import { EXCERPT_MAX, FEEDBACK_KINDS, NOTE_MAX, PLACE_MAX, REJECT_REASONS } from "./labels";
import { findSubject } from "./subject";

/** Each function here is reachable by a direct POST, so each one checks by itself who is asking and what was sent. */

export type Answer = { ok: true } | { ok: false; error: string; reason?: "signed-out" };

const PER_DAY = 10;

async function safely(run: () => Promise<Answer>): Promise<Answer> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof CommunityError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "קלט לא תקין" };
    console.error("[feedback] action failed", error);
    return { ok: false, error: "משהו השתבש, ולא נשמר דבר. הטקסט נשאר כאן, ואפשר לנסות שוב." };
  }
}

const words = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const report = z.object({
  about: z.string().max(300),
  spot: z.string().max(200).optional(),
  place: words(PLACE_MAX),
  excerpt: words(EXCERPT_MAX),
  kind: z.enum(Object.keys(FEEDBACK_KINDS) as [keyof typeof FEEDBACK_KINDS]).nullish(),
  note: z.string().trim().min(5, "כתבו בכמה מילים מה לא בסדר.").max(NOTE_MAX, `אפשר לכתוב עד ${NOTE_MAX} תווים.`),
});
export type Report = z.input<typeof report>;

export async function sendFeedback(input: Report): Promise<Answer> {
  return safely(async () => {
    const user = await getSignedInUser();
    if (!user) return { ok: false, reason: "signed-out", error: "כדי לשלוח צריך להיכנס לאתר. מה שכתבתם נשמר, ותחזרו לכאן." };
    if (await getViewMode()) return { ok: false, error: "בתצוגת מבקר שום דבר לא נשמר." };
    const p = report.parse(input);
    const subject = await findSubject(p.about, p.spot);
    if (!subject) return { ok: false, error: "התוכן הזה כבר לא נמצא באתר." };
    return atomic(async () => {
      // one at a time for each person, so that many requests at once do not all find room
      await db().execute(sql`select pg_advisory_xact_lock(hashtext(${`feedback:${user.id}`}))`);
      const [same] = await db().select({ id: contentFeedback.id }).from(contentFeedback).where(and(eq(contentFeedback.userId, user.id), eq(contentFeedback.about, p.about), eq(contentFeedback.note, p.note), eq(contentFeedback.status, "open"))).limit(1);
      if (same) return { ok: true };
      const [today] = await db().select({ n: count() }).from(contentFeedback).where(and(eq(contentFeedback.userId, user.id), gt(contentFeedback.createdAt, new Date(Date.now() - 86_400_000))));
      if (today!.n >= PER_DAY) return { ok: false, error: "הגעתם למספר הדיווחים המרבי ליום. אפשר להמשיך מחר." };
      await db()
        .insert(contentFeedback)
        .values({ userId: user.id, about: p.about, title: subject.title, href: subject.href, place: subject.place ?? p.place, excerpt: p.excerpt, kind: p.kind ?? null, note: p.note });
      revalidatePath("/admin", "layout");
      revalidatePath("/notifications");
      return { ok: true };
    });
  });
}

/* ───────────── For managers ───────────── */

const id = z.number().int().positive().max(2_147_483_647);

/** Runs with the report locked, so that two managers (or two taps) cannot both decide on it. */
async function manager(feedbackId: number, run: (me: string, f: typeof contentFeedback.$inferSelect) => Promise<Answer>): Promise<Answer> {
  return safely(async () => {
    const user = await getSignedInUser();
    if (!user || !(await canManage())) return { ok: false, reason: "signed-out", error: "צריך להתחבר שוב כמנהל." };
    const r = await atomic(async () => {
      const [f] = await db().select().from(contentFeedback).where(eq(contentFeedback.id, id.parse(feedbackId))).limit(1).for("update");
      return f ? run(user.id, f) : ({ ok: false, error: "הדיווח לא נמצא. אולי החשבון של המדווח נמחק." } as const);
    });
    if (r.ok) {
      revalidatePath("/admin", "layout");
      revalidatePath("/notifications");
      revalidatePath("/dashboard");
    }
    return r;
  });
}

const answer = words(1_000);
const decision = z.discriminatedUnion("accept", [
  z.object({ accept: z.literal(true), answer }),
  z
    .object({ accept: z.literal(false), reason: z.enum(Object.keys(REJECT_REASONS) as [keyof typeof REJECT_REASONS], "בחרו סיבה"), answer })
    .refine((d) => d.reason !== "other" || d.answer, "כשהסיבה היא \"סיבה אחרת\" צריך לכתוב הסבר למדווח."),
]);

export async function decideFeedback(feedbackId: number, input: z.input<typeof decision>): Promise<Answer> {
  return manager(feedbackId, async (me, f) => {
    const d = decision.parse(input);
    if (f.status !== "open") return { ok: false, error: "כבר הוחלט על הדיווח הזה. רעננו את העמוד." };
    await db()
      .update(contentFeedback)
      .set({ status: d.accept ? "accepted" : "rejected", reason: d.accept ? null : d.reason, answer: d.answer, decidedBy: me, decidedAt: new Date(), fixedAt: null })
      .where(eq(contentFeedback.id, f.id));
    // managers earn nothing from their own reports
    if (d.accept && f.userId !== me) await giveXp(db(), { userId: f.userId, kind: "feedback", ref: String(f.id) });
    await notify([f.userId], d.accept ? "feedback-accepted" : "feedback-rejected", { feedbackId: f.id, actorId: me });
    return { ok: true };
  });
}

/** Back to the open reports, without the XP. A notification that was not read yet disappears. */
export async function undoFeedback(feedbackId: number): Promise<Answer> {
  return manager(feedbackId, async (me, f) => {
    if (f.status === "open") return { ok: true };
    await db().update(contentFeedback).set({ status: "open", reason: null, answer: null, decidedBy: null, decidedAt: null, fixedAt: null }).where(eq(contentFeedback.id, f.id));
    await takeBackXp(db(), { kind: "feedback", ref: String(f.id) });
    const unread = await db().delete(notifications).where(and(eq(notifications.feedbackId, f.id), eq(notifications.kind, `feedback-${f.status}`), isNull(notifications.readAt))).returning({ id: notifications.id });
    if (!unread.length && f.status === "accepted" && f.decidedBy !== f.userId) await notify([f.userId], "feedback-undone", { feedbackId: f.id, actorId: me });
    return { ok: true };
  });
}

/** The content was corrected, or not yet after all. */
export async function markFixed(feedbackId: number, on: boolean): Promise<Answer> {
  return manager(feedbackId, async (_, f) => {
    if (f.status !== "accepted") return { ok: false, error: "הדיווח הזה לא התקבל. רעננו את העמוד." };
    await db().update(contentFeedback).set({ fixedAt: z.boolean().parse(on) ? new Date() : null }).where(eq(contentFeedback.id, f.id));
    return { ok: true };
  });
}
