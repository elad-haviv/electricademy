import { and, eq, inArray, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/**
 * The Pro plan given by hand, to an account that did not pay for it: the site owner, testers, guests.
 * It is an ordinary `subscription` row with provider "manual", so the rest of the site (getAccess) needs
 * to know nothing about it. Used by the command line in access.ts. Paid rows are never touched.
 */
export const MANUAL_PROVIDER = "manual";
/** Rows this module may change: its own, and the ones an earlier, environment-driven grant left behind. */
const BY_HAND = [MANUAL_PROVIDER, "grant"];

type Db = PostgresJsDatabase<typeof schema>;
const { users, subscriptions } = schema;

export const isEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);

async function findUser(db: Db, email: string) {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, email.trim().toLowerCase())).limit(1);
  return user ?? null;
}

/** Gives the account the Pro plan. "no-account": nobody signed in with this address yet. */
export async function givePro(db: Db, email: string): Promise<"given" | "already" | "no-account"> {
  return db.transaction(async (tx) => {
    const user = await findUser(tx, email);
    if (!user) return "no-account";
    const [row] = await tx
      .select({ id: subscriptions.id, status: subscriptions.status, provider: subscriptions.provider })
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, user.id), eq(subscriptions.plan, "pro"), inArray(subscriptions.provider, BY_HAND)))
      .limit(1);
    if (!row) {
      await tx.insert(subscriptions).values({ userId: user.id, plan: "pro", status: "active", provider: MANUAL_PROVIDER });
      return "given";
    }
    await tx.update(subscriptions).set({ status: "active", provider: MANUAL_PROVIDER, providerRef: null, currentPeriodEnd: null }).where(eq(subscriptions.id, row.id));
    return row.status === "active" && row.provider === MANUAL_PROVIDER ? "already" : "given";
  });
}

/** Takes a hand-given Pro plan back. Returns how many rows were cancelled, or null when there is no such account. */
export async function revokePro(db: Db, email: string): Promise<number | null> {
  return db.transaction(async (tx) => {
    const user = await findUser(tx, email);
    if (!user) return null;
    const cancelled = await tx
      .update(subscriptions)
      .set({ status: "canceled" })
      .where(and(eq(subscriptions.userId, user.id), inArray(subscriptions.provider, BY_HAND), inArray(subscriptions.status, ["active", "trialing"])))
      .returning({ id: subscriptions.id });
    return cancelled.length;
  });
}

/** Makes the account an admin of the site, or an ordinary member again. false: there is no such account. */
export async function setRole(db: Db, email: string, role: "admin" | "member"): Promise<boolean> {
  const user = await findUser(db, email);
  if (!user) return false;
  await db.update(users).set({ role }).where(eq(users.id, user.id));
  return true;
}

export async function listAdmins(db: Db) {
  return db.select({ email: users.email }).from(users).where(eq(users.role, "admin"));
}

/** Every subscription that gives its account a plan right now, paid or by hand. */
export async function listActivePlans(db: Db) {
  return db
    .select({ email: users.email, plan: subscriptions.plan, status: subscriptions.status, provider: subscriptions.provider, since: subscriptions.createdAt })
    .from(subscriptions)
    .innerJoin(users, eq(users.id, subscriptions.userId))
    .where(inArray(subscriptions.status, ["active", "trialing"]))
    .orderBy(subscriptions.createdAt);
}
