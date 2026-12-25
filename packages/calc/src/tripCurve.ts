/**
 * Time-current curve of a circuit breaker with an electronic trip unit (functions L, S, I and G).
 *
 * Settings and tolerances follow the published tables of the MicroLogic 5.0 A / 6.0 A control units:
 * - Long time: no trip below 1.05 Ir, trips above 1.20 Ir; time accuracy at 6 Ir is 0 / -20 %.
 * - Short time, instantaneous and ground fault: pick-up accuracy ±10 %.
 * - Delay steps 0 … 0.4 s: shortest and longest trip time per step (DELAY_BAND).
 * The long-time formula is a thermal image fitted here to the published times at 1.5, 6 and 7.2 Ir (see the test).
 * A model for learning; a real setting is checked against the manufacturer's own curve.
 */

export type TripFunction = "L" | "S" | "I" | "G";

export interface TripSettings {
  /** Rated current of the breaker, A. */
  In: number;
  /** Long-time pick-up, × In. */
  ir: number;
  /** Long-time delay at 6 Ir, s. */
  tr: number;
  /** Short-time pick-up, × Ir. */
  isd: number;
  /** Short-time delay, s. */
  tsd: DelayStep;
  /** Inverse-time (I²t) short-time delay below 10 Ir. */
  i2t: boolean;
  /** Instantaneous pick-up, × In; null is OFF. */
  ii: number | null;
  /** Ground-fault protection, or null when the unit has none. `step` is the dial position, 0 (A) to 8 (J). */
  ground: { step: number; tg: DelayStep } | null;
}

export const DELAY_STEPS = [0, 0.1, 0.2, 0.3, 0.4] as const;
export type DelayStep = (typeof DELAY_STEPS)[number];

export const TRIP_OPTIONS = {
  In: [250, 400, 630, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000],
  ir: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.98, 1],
  tr: [0.5, 1, 2, 4, 8, 12, 16, 20, 24],
  isd: [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10],
  ii: [2, 3, 4, 6, 8, 10, 12, 15, null],
} as const;

/** Shortest and longest trip time for each delay step, s. */
const DELAY_BAND: Record<DelayStep, readonly [number, number]> = {
  0: [0.02, 0.08],
  0.1: [0.08, 0.14],
  0.2: [0.14, 0.2],
  0.3: [0.23, 0.32],
  0.4: [0.35, 0.5],
};
const INSTANT: readonly [number, number] = [0.02, 0.05];

const GROUND_SMALL = [0.3, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const GROUND_MEDIUM = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const GROUND_LARGE = [500, 640, 720, 800, 880, 960, 1040, 1120, 1200];
export const GROUND_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "J"] as const;

/** Ground-fault pick-up in amperes for a dial position. */
export function groundPickup(In: number, step: number): number {
  if (In > 1200) return GROUND_LARGE[step]!;
  return Math.round((In <= 400 ? GROUND_SMALL : GROUND_MEDIUM)[step]! * In);
}

/** Which edge of the tolerance band: the earliest trip, the latest, or the middle of the band. */
export type CurveEdge = "min" | "mid" | "max";
export interface Trip {
  fn: TripFunction;
  /** Seconds. */
  t: number;
}

const LONG: Record<CurveEdge, { pickup: number; time: number }> = {
  min: { pickup: 1.05, time: 0.8 },
  mid: { pickup: 1.125, time: 0.9 },
  max: { pickup: 1.2, time: 1 },
};
const PICKUP: Record<CurveEdge, number> = { min: 0.9, mid: 1, max: 1.1 };
const pick = (band: readonly [number, number], edge: CurveEdge) =>
  edge === "min" ? band[0] : edge === "max" ? band[1] : Math.sqrt(band[0] * band[1]);

/** The pick-up currents in amperes on one edge of the band. */
export function pickups(s: TripSettings, edge: CurveEdge = "mid") {
  const Ir = s.ir * s.In;
  return {
    L: LONG[edge].pickup * Ir,
    S: PICKUP[edge] * s.isd * Ir,
    I: s.ii === null ? null : PICKUP[edge] * s.ii * s.In,
    G: s.ground ? PICKUP[edge] * groundPickup(s.In, s.ground.step) : null,
  };
}

/** Trip time for a phase current, or null when that edge of the curve does not trip. */
export function phaseTrip(s: TripSettings, current: number, edge: CurveEdge): Trip | null {
  const at = pickups(s, edge);
  if (current <= at.L) return null;
  const x = current / (s.ir * s.In);
  const { pickup, time } = LONG[edge];
  const heat = (m: number) => Math.log(m ** 2 / (m ** 2 - pickup ** 2));
  let trip: Trip = { fn: "L", t: Math.max(pick(INSTANT, edge), (time * s.tr * heat(x)) / heat(6)) };
  if (current >= at.S) {
    const slope = s.i2t && s.tsd > 0 ? Math.max(1, (10 / x) ** 2) : 1;
    const t = pick(DELAY_BAND[s.tsd], edge) * slope;
    if (t < trip.t) trip = { fn: "S", t };
  }
  if (at.I !== null && current >= at.I) {
    const t = pick(INSTANT, edge);
    if (t < trip.t) trip = { fn: "I", t };
  }
  return trip;
}

/** Trip time for a current to earth, or null when that edge does not trip. */
export function groundTrip(s: TripSettings, current: number, edge: CurveEdge): Trip | null {
  const at = pickups(s, edge).G;
  if (at === null || !s.ground || current < at) return null;
  return { fn: "G", t: pick(DELAY_BAND[s.ground.tg], edge) };
}

/** Currents at which to sample the curve: an even logarithmic grid, and both sides of every step. */
export function sampleCurrents(s: TripSettings, from: number, to: number, points = 160): number[] {
  const grid = Array.from({ length: points + 1 }, (_, i) => from * (to / from) ** (i / points));
  const steps = (["min", "mid", "max"] as const).flatMap((e) => Object.values(pickups(s, e)).filter((v) => v !== null));
  const edges = steps.flatMap((v) => [v * (1 - 1e-6), v * (1 + 1e-6)]).filter((v) => v > from && v < to);
  return [...grid, ...edges].sort((a, b) => a - b);
}
