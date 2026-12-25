import "server-only";
import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { can, type Access } from "@electricademy/auth";
import { getDb, simSessions, simulators } from "@electricademy/db";
import { withSimEdits } from "./edits/catalog";
import { canView, visibleTo } from "./visibility";

export type SimulatorRow = typeof simulators.$inferSelect;

/** One simulator, or null when it does not exist or the person behind this request may not see it. */
export const getSimulator = cache(async (slug: string): Promise<SimulatorRow | null> => {
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  const [row] = await withSimEdits(await getDb().select().from(simulators).where(eq(simulators.slug, slug)).limit(1));
  return row && (await canView(row)) ? row : null;
});

/** The simulators the person behind this request may see. */
export const listSimulators = cache(async () => visibleTo(await listAllSimulators()));

/** Every registered simulator, public or not. Only for checks that carry no viewer; never for showing a list. */
export const listAllSimulators = cache(async () => withSimEdits(await getDb().select().from(simulators).orderBy(asc(simulators.sortOrder))));

/** One registered simulator, public or not. Only for checks that carry no viewer. */
export async function getRegisteredSimulator(slug: string): Promise<SimulatorRow | null> {
  return (await listAllSimulators()).find((s) => s.slug === slug) ?? null;
}

/** A simulator that this site serves itself (app/sim-app), as opposed to a lab with a site of its own. */
export function isOwnSimulator(sim: Pick<SimulatorRow, "url">): boolean {
  return sim.url.startsWith("/sim-app/");
}

/** The exact origin a simulator runs on; postMessage traffic is only accepted from / sent to it. */
export function simulatorOrigin(sim: Pick<SimulatorRow, "url">): string | null {
  try {
    const url = new URL(sim.url);
    return url.protocol === "https:" || url.hostname === "localhost" ? url.origin : null;
  } catch {
    return null;
  }
}

export function canUseSimulator(sim: Pick<SimulatorRow, "tier">, access: Access): boolean {
  return sim.tier === "free" || can(access, "simulators.pro");
}

/** A user's simulator events, latest first (dashboard). */
export function listSimEvents(userId: string, limit = 500) {
  return getDb()
    .select({ slug: simSessions.simulatorSlug, event: simSessions.event, payload: simSessions.payload, at: simSessions.createdAt })
    .from(simSessions)
    .where(eq(simSessions.userId, userId))
    .orderBy(desc(simSessions.createdAt))
    .limit(limit);
}
