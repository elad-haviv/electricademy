"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { can } from "@electricademy/auth";
import { loadExamBank } from "@electricademy/content";
import { examComments, getDb, users } from "@electricademy/db";
import type { FormState } from "./actions";
import { guardExamContent } from "./contentGuard";
import { getCurrentAccess, getWriter } from "./session";
import { seesHidden } from "./visibility";
import { giveXp, takeBackXp } from "./xpStore";

/** One person's help is given once for each comment that was marked. */
const helpAward = (commentId: number) => ({ kind: "help", ref: `exam:${commentId}` }) as const;

async function isSuspended(userId: string): Promise<boolean> {
  const [writer] = await getDb().select({ until: users.suspendedUntil }).from(users).where(eq(users.id, userId)).limit(1);
  return Boolean(writer?.until && writer.until > new Date());
}

const commentSchema = z.object({
  n: z.coerce.number().int().positive(),
  parentId: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().positive().optional()),
  body: z.string().trim().min(2, "התגובה קצרה מדי").max(5000, "התגובה ארוכה מדי"),
  suggestedAnswer: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(1).max(4).optional()),
});

export async function addExamComment(_: FormState, formData: FormData): Promise<FormState> {
  const n = formData.get("n");
  const user = await getWriter();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(`/license-exam/q/${/^\d+$/.test(String(n)) ? n : ""}`)}`);
  if (!can(await getCurrentAccess(), "community.post")) return { error: "אין הרשאה לפרסם" };
  if (await isSuspended(user.id)) return { error: "הכתיבה בקהילה הושעתה. הפרטים נמצאים בהתראות." };
  // shares the per-minute request limit with the rest of the bank
  const guard = await guardExamContent(user.id, {});
  if (!guard.ok) return { error: guard.message };

  const parsed = commentSchema.safeParse({
    n,
    parentId: formData.get("parentId"),
    body: formData.get("body"),
    suggestedAnswer: formData.get("suggestedAnswer"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "קלט לא תקין" };
  const q = loadExamBank().byNumber.get(parsed.data.n);
  if (!q) return { error: "השאלה לא נמצאה" };

  const db = getDb();
  let parentId = parsed.data.parentId ?? null;
  if (parentId) {
    const [parent] = await db
      .select({ id: examComments.id, parentId: examComments.parentId, n: examComments.questionN })
      .from(examComments)
      .where(eq(examComments.id, parentId))
      .limit(1);
    if (!parent || parent.n !== q.n) return { error: "התגובה שעניתם עליה לא נמצאה" };
    parentId = parent.parentId ?? parent.id; // replies stay one level deep
  }

  await db.insert(examComments).values({
    questionN: q.n,
    questionSerial: q.serial,
    authorId: user.id,
    parentId,
    body: parsed.data.body,
    suggestedAnswer: parentId ? null : (parsed.data.suggestedAnswer ?? null),
  });
  revalidatePath(`/license-exam/q/${q.n}`);
  return { ok: true };
}

export async function deleteExamComment(formData: FormData) {
  const user = await getWriter();
  if (!user) return;
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  const row = await getDb().transaction(async (tx) => {
    const [gone] = await tx
      .update(examComments)
      .set({ deletedAt: new Date(), helpedAt: null })
      .where(and(eq(examComments.id, id), eq(examComments.authorId, user.id), isNull(examComments.deletedAt)))
      .returning({ n: examComments.questionN });
    if (gone) await takeBackXp(tx, helpAward(id));
    return gone;
  });
  if (row) revalidatePath(`/license-exam/q/${row.n}`);
}

/**
 * Marks the comment that helped, or takes the mark off. Whoever wrote the comment at the top marks one of the replies to it;
 * a manager may mark any comment. Never one's own: the mark gives its writer XP.
 */
export async function markExamHelp(formData: FormData) {
  const user = await getWriter();
  if (!user || (await isSuspended(user.id))) return;
  const id = Number(formData.get("id"));
  const on = formData.get("on") === "1";
  if (!Number.isInteger(id)) return;
  const manages = await seesHidden();
  const n = await getDb().transaction(async (tx) => {
    const [found] = await tx.select({ parentId: examComments.parentId }).from(examComments).where(eq(examComments.id, id)).limit(1);
    if (!found) return null;
    // two marks at once under the same comment wait for each other here
    const [top] = await tx.select({ authorId: examComments.authorId, deletedAt: examComments.deletedAt }).from(examComments).where(eq(examComments.id, found.parentId ?? id)).for("update");
    const [c] = await tx.select().from(examComments).where(eq(examComments.id, id)).for("update");
    if (!top || !c || c.deletedAt || c.authorId === user.id) return null;
    const asked = c.parentId !== null && top.authorId === user.id && !top.deletedAt;
    if (!asked && !manages) return null;
    if ((c.helpedAt !== null) === on) return c.questionN;

    if (on && c.parentId !== null) {
      const others = await tx
        .update(examComments)
        .set({ helpedAt: null })
        .where(and(eq(examComments.parentId, c.parentId), ne(examComments.id, id)))
        .returning({ id: examComments.id });
      for (const o of others) await takeBackXp(tx, helpAward(o.id));
    }
    await tx.update(examComments).set({ helpedAt: on ? new Date() : null }).where(eq(examComments.id, id));
    // an asker who answers under their own comment helped nobody else
    const helpedSomeone = c.parentId === null || c.authorId !== top.authorId;
    if (on && helpedSomeone) await giveXp(tx, { ...helpAward(id), userId: c.authorId });
    else await takeBackXp(tx, helpAward(id));
    return c.questionN;
  });
  if (n !== null) revalidatePath(`/license-exam/q/${n}`);
}
