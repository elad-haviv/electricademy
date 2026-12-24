import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/**
 * Pro without a payment, for the people listed in PRO_GRANT_EMAILS (the site owner, testers, guests).
 * The list is the single source of truth: a listed account holds an active `subscription` row with
 * provider "grant", and a row whose account is no longer listed is cancelled. Applied when the container
 * starts (seed.ts) and when someone signs in (apps/web/src/auth.ts), so a person who is listed before
 * they ever signed in gets Pro at their first sign-in.
 */
export const GRANT_PROVIDER = "grant";

/** "a@x.com, B@y.com;c@z.com" → lower-cased, de-duplicated addresses; anything that is not an address is dropped. */
export function parseGrantEmails(value: string | undefined | null): string[] {
  const found = (value ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  return [...new Set(found)];
}

export interface GrantResult {
  /** Listed accounts that hold the grant now. */
  active: number;
  /** Grants cancelled because the account is no longer listed. */
  revoked: number;
  /** Listed addresses with no account yet: they get the grant when they sign in. */
  waiting: number;
}

/**
 * Makes the grants in the database match the list. With `userId`, only that account is looked at
 * (the sign-in path); without it, every account (the start-up path).
 */
export async function syncProGrants(db: PostgresJsDatabase<typeof schema>, emails: readonly string[], userId?: string): Promise<GrantResult> {
  const { users, subscriptions } = schema;
  const one = userId ? eq(users.id, userId) : undefined;
  const email = sql<string>`lower(${users.email})`;
  return db.transaction(async (tx) => {
    const listed = emails.length ? await tx.select({ id: users.id }).from(users).where(and(inArray(email, [...emails]), one)) : [];
    const ids = listed.map((u) => u.id);
    const granted = and(eq(subscriptions.provider, GRANT_PROVIDER), eq(subscriptions.plan, "pro"));

    const held = ids.length ? await tx.select({ id: subscriptions.id, userId: subscriptions.userId }).from(subscriptions).where(and(granted, inArray(subscriptions.userId, ids))) : [];
    if (held.length) {
      await tx.update(subscriptions).set({ status: "active", currentPeriodEnd: null }).where(inArray(subscriptions.id, held.map((h) => h.id)));
    }
    const has = new Set(held.map((h) => h.userId));
    const fresh = ids.filter((id) => !has.has(id));
    if (fresh.length) {
      await tx.insert(subscriptions).values(fresh.map((id) => ({ userId: id, plan: "pro" as const, status: "active" as const, provider: GRANT_PROVIDER, providerRef: "PRO_GRANT_EMAILS" })));
    }

    const revoked = await tx
      .update(subscriptions)
      .set({ status: "canceled" })
      .where(and(granted, eq(subscriptions.status, "active"), userId ? eq(subscriptions.userId, userId) : undefined, ids.length ? notInArray(subscriptions.userId, ids) : undefined))
      .returning({ id: subscriptions.id });

    return { active: ids.length, revoked: revoked.length, waiting: userId ? 0 : emails.length - ids.length };
  });
}
