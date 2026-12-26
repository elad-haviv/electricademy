import "server-only";
import { cache } from "react";
import { and, desc, eq, isNotNull, isNull, ne, or, type SQL } from "drizzle-orm";
import { contentFeedback, getDb, users } from "@electricademy/db";
import { authorColumns, type Author } from "@/lib/community/store";
import { inOrder, type FeedbackKind, type FeedbackStatus, type RejectReason } from "./labels";

/** Reading the reports of mistakes. Only the reporter and the managers see a report. */

export interface FeedbackRow {
  id: number;
  about: string;
  title: string;
  href: string;
  place: string | null;
  excerpt: string | null;
  kind: FeedbackKind | null;
  note: string;
  status: FeedbackStatus;
  reason: RejectReason | null;
  answer: string | null;
  decidedAt: Date | null;
  fixedAt: Date | null;
  at: Date;
}
export interface ManagedFeedback extends FeedbackRow {
  reporter: Author;
}

const row = (f: typeof contentFeedback.$inferSelect): FeedbackRow => ({
  id: f.id,
  about: f.about,
  title: f.title,
  href: f.href,
  place: f.place,
  excerpt: f.excerpt,
  kind: f.kind as FeedbackKind | null,
  note: f.note,
  status: f.status as FeedbackStatus,
  reason: f.reason as RejectReason | null,
  answer: f.answer,
  decidedAt: f.decidedAt,
  fixedAt: f.fixedAt,
  at: f.createdAt,
});

export async function listOwnFeedback(userId: string): Promise<FeedbackRow[]> {
  return (await getDb().select().from(contentFeedback).where(eq(contentFeedback.userId, userId)).orderBy(desc(contentFeedback.id)).limit(50)).map(row);
}

const toFix = and(eq(contentFeedback.status, "accepted"), isNull(contentFeedback.fixedAt));

/** For managers: what waits for a decision, what was accepted and not corrected yet, and the last ones that are done. */
export async function listFeedback(): Promise<{ open: ManagedFeedback[]; toFix: ManagedFeedback[]; done: ManagedFeedback[] }> {
  const read = (where: SQL | undefined) =>
    getDb().select({ f: contentFeedback, reporter: authorColumns }).from(contentFeedback).innerJoin(users, eq(users.id, contentFeedback.userId)).where(where);
  const [open, waiting, done] = await Promise.all([
    read(eq(contentFeedback.status, "open")).orderBy(contentFeedback.id).limit(300),
    read(toFix).orderBy(contentFeedback.id).limit(300),
    read(and(ne(contentFeedback.status, "open"), or(eq(contentFeedback.status, "rejected"), isNotNull(contentFeedback.fixedAt)))).orderBy(desc(contentFeedback.decidedAt)).limit(50),
  ]);
  const full = (rows: typeof open) => rows.map((r) => ({ ...row(r.f), reporter: r.reporter }));
  return { open: inOrder(full(open)), toFix: inOrder(full(waiting)), done: full(done) };
}

/** Reports that wait for a decision. */
export const countOpenFeedback = cache(async () => getDb().$count(contentFeedback, eq(contentFeedback.status, "open")));
