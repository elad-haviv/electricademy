/*
 * The network and the switching rules of the Flow Engine demo on the home page.
 * The same network was built in Flow Engine itself (develop, v92) and the short-circuit
 * figures below are its results: N2XY 35 mm² × 40 m from each feeder breaker to its load.
 */

export type BreakerId = "q0" | "q1" | "q2" | "q3";
export type LoadId = "l1" | "l2" | "l3";
export type BreakerState = "closed" | "open" | "trip";

export const FEEDERS = [
  { breaker: "q1", load: "l1", name: "תאורה", kva: 25, pf: 0.95, rating: 63 },
  { breaker: "q2", load: "l2", name: "מיזוג אוויר", kva: 60, pf: 0.85, rating: 125 },
  { breaker: "q3", load: "l3", name: "משאבות", kva: 40, pf: 0.8, rating: 80 },
] as const;
export type Feeder = (typeof FEEDERS)[number];

export const BREAKERS: Record<BreakerId, { label: string; rating: number; icu: number; ikMax: number }> = {
  q0: { label: "Q0", rating: 1000, icu: 25, ikMax: 15.6 },
  q1: { label: "Q1", rating: 63, icu: 25, ikMax: 15.4 },
  q2: { label: "Q2", rating: 125, icu: 25, ikMax: 15.4 },
  q3: { label: "Q3", rating: 80, icu: 25, ikMax: 15.4 },
};
/** Fault current at a load, through its feeder breaker (A). */
export const LOAD_FAULT_A = 8600;

export interface Network {
  breakers: Record<BreakerId, BreakerState>;
  /** Loads with a short circuit that was not repaired yet. */
  faults: readonly LoadId[];
}
export const INITIAL: Network = { breakers: { q0: "closed", q1: "closed", q2: "closed", q3: "closed" }, faults: [] };

/** A closed feeder breaker that supplies a short circuit trips; the main breaker stays closed. */
function settle(net: Network): Network {
  if (net.breakers.q0 !== "closed") return net;
  const breakers = { ...net.breakers };
  for (const f of FEEDERS) if (breakers[f.breaker] === "closed" && net.faults.includes(f.load)) breakers[f.breaker] = "trip";
  return { ...net, breakers };
}

/** Closed opens, open closes, and a tripped breaker is first reset to open. */
export function operate(net: Network, id: BreakerId): Network {
  return settle({ ...net, breakers: { ...net.breakers, [id]: net.breakers[id] === "open" ? "closed" : "open" } });
}

export function toggleFault(net: Network, load: LoadId): Network {
  const faults = net.faults.includes(load) ? net.faults.filter((l) => l !== load) : [...net.faults, load];
  return settle({ ...net, faults });
}

export const busLive = (net: Network) => net.breakers.q0 === "closed";
export const feederLive = (net: Network, f: Feeder) => busLive(net) && net.breakers[f.breaker] === "closed";

export interface Flow {
  /** kW */
  p: number;
  /** kvar */
  q: number;
  /** kVA */
  s: number;
  pf: number;
}
export function flowOf(feeders: readonly Feeder[]): Flow {
  const p = feeders.reduce((sum, f) => sum + f.kva * f.pf, 0);
  const q = feeders.reduce((sum, f) => sum + f.kva * Math.sqrt(1 - f.pf ** 2), 0);
  const s = Math.hypot(p, q);
  return { p, q, s, pf: s ? p / s : 0 };
}
export const totalFlow = (net: Network) => flowOf(FEEDERS.filter((f) => feederLive(net, f)));
/** Phase current at 400 V (A). */
export const amps = (kva: number) => (kva * 1000) / (Math.sqrt(3) * 400);

/** What flows through a breaker (A). */
export function breakerAmps(net: Network, id: BreakerId): number {
  if (id === "q0") return amps(totalFlow(net).s);
  const f = FEEDERS.find((x) => x.breaker === id)!;
  return feederLive(net, f) ? amps(f.kva) : 0;
}
