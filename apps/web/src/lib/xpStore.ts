import "server-only";
import { and, count, eq, gt, ne, sql } from "drizzle-orm";
import { getDb, users, xpAwards, type Database } from "@electricademy/db";
import { XP_DAILY, XP_KINDS, type XpKind } from "./xp";

/** The database, or the transaction of the action that gives the XP: then both happen or neither. */
type Db = Database | Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Gives XP once for each `ref`, however many times it is called, and up to XP_DAILY. Returns what was added now. */
export async function giveXp(db: Db, { userId, kind, ref }: { userId: string; kind: XpKind; ref: string }): Promise<number> {
  return db.transaction(async (tx) => {
    const amount = XP_KINDS[kind];
    const most = XP_DAILY[kind];
    if (most !== undefined) {
      // whoever gives this person XP at the same moment waits, or both would count the same day
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
      const [day] = await tx.select({ n: count() }).from(xpAwards).where(and(eq(xpAwards.userId, userId), eq(xpAwards.kind, kind), gt(xpAwards.createdAt, sql`now() - interval '1 day'`)));
      if (day!.n >= most) return 0;
    }
    const [given] = await tx.insert(xpAwards).values({ userId, kind, ref, amount }).onConflictDoNothing().returning({ amount: xpAwards.amount });
    if (!given) return 0;
    await tx.update(users).set({ xp: sql`${users.xp} + ${amount}` }).where(eq(users.id, userId));
    return amount;
  });
}

/** Takes back what was given for `ref`, if it was: from everyone who has it, except the one who keeps it. */
export async function takeBackXp(db: Db, { kind, ref, except }: { kind: XpKind; ref: string; except?: string }): Promise<void> {
  await db.transaction(async (tx) => {
    const taken = await tx
      .delete(xpAwards)
      .where(and(eq(xpAwards.kind, kind), eq(xpAwards.ref, ref), except === undefined ? undefined : ne(xpAwards.userId, except)))
      .returning({ userId: xpAwards.userId, amount: xpAwards.amount });
    for (const t of taken) await tx.update(users).set({ xp: sql`greatest(${users.xp} - ${t.amount}, 0)` }).where(eq(users.id, t.userId));
  });
}

/** How many times the member got XP of each kind. */
export async function countXp(userId: string): Promise<Record<XpKind, number>> {
  const rows = await getDb().select({ kind: xpAwards.kind, n: count() }).from(xpAwards).where(eq(xpAwards.userId, userId)).groupBy(xpAwards.kind);
  return Object.fromEntries(Object.keys(XP_KINDS).map((k) => [k, rows.find((r) => r.kind === k)?.n ?? 0])) as Record<XpKind, number>;
}
