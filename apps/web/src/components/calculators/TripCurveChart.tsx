"use client";

import { groundTrip, phaseTrip, pickups, sampleCurrents, type CurveEdge, type Trip, type TripFunction, type TripSettings } from "@electricademy/calc";

/** One colour per protection function, on the tool's dark panel. */
export const FN_COLOR: Record<TripFunction, string> = { L: "#ffd23f", S: "#ff9a3c", I: "#ff6b72", G: "#4fd68f" };

const W = 440;
const H = 372;
const BOX = { left: 50, right: 428, top: 14, bottom: 326 };
const T_MIN = 0.01;
const T_MAX = 10_000;
const TIMES: [number, string][] = [
  [0.01, "10ms"],
  [0.1, "0.1s"],
  [1, "1s"],
  [10, "10s"],
  [60, "1min"],
  [600, "10min"],
  [3600, "1h"],
];

/** The range of the current axis for a breaker rating. */
export const currentRange = (In: number): [number, number] => [In * 0.1, In * 40];

const amps = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}kA` : `${v}A`);
const same = (a: Trip | null, b: Trip | null) => a?.fn === b?.fn;

export interface TripCurveChartProps {
  settings: TripSettings;
  /** A kept curve, drawn as a dashed line for comparison. */
  kept: TripSettings | null;
  /** The function whose dial was touched last; the others are dimmed. */
  active: TripFunction | null;
  test: { current: number; earth: boolean };
  label: string;
}

export function TripCurveChart({ settings, kept, active, test, label }: TripCurveChartProps) {
  const [from, to] = currentRange(settings.In);
  const x = (i: number) => BOX.left + ((BOX.right - BOX.left) * Math.log(i / from)) / Math.log(to / from);
  const y = (t: number) => BOX.bottom - ((BOX.bottom - BOX.top) * Math.log(Math.min(T_MAX, Math.max(T_MIN, t)) / T_MIN)) / Math.log(T_MAX / T_MIN);
  const point = (i: number, t: number) => `${x(i).toFixed(1)},${y(t).toFixed(1)}`;

  const line = (s: TripSettings, trip: (i: number) => Trip | null) => {
    // One run per function, each starting where the last one ended, so the steps between them are drawn too.
    const runs: { fn: TripFunction; points: string[] }[] = [];
    let last: { i: number; trip: Trip } | null = null;
    for (const i of sampleCurrents(s, from, to)) {
      const now = trip(i);
      if (!now) continue;
      if (!last || !same(last.trip, now)) runs.push({ fn: now.fn, points: [last ? point(last.i, last.trip.t) : point(i, T_MAX)] });
      runs.at(-1)!.points.push(point(i, now.t));
      last = { i, trip: now };
    }
    return runs;
  };

  const band = (trip: (i: number, edge: CurveEdge) => Trip | null) => {
    const runs: { fn: TripFunction; low: string[]; high: string[] }[] = [];
    let previous: { i: number; low: Trip; high: number } | null = null;
    for (const i of sampleCurrents(settings, from, to)) {
      const low = trip(i, "min");
      if (!low) continue;
      const high = trip(i, "max")?.t ?? T_MAX;
      const run = runs.at(-1);
      if (!run || run.fn !== low.fn) {
        runs.push({ fn: low.fn, low: [], high: [] });
        if (previous) {
          runs.at(-1)!.low.push(point(previous.i, previous.low.t));
          runs.at(-1)!.high.push(point(previous.i, previous.high));
        }
      }
      runs.at(-1)!.low.push(point(i, low.t));
      runs.at(-1)!.high.push(point(i, high));
      previous = { i, low, high };
    }
    return runs;
  };

  const phase = (i: number) => phaseTrip(settings, i, "mid");
  const earth = (i: number) => groundTrip(settings, i, "mid");
  const dim = (fn: TripFunction) => (active && active !== fn ? 0.45 : 1);
  const testTrip = test.earth ? groundTrip : phaseTrip;
  const earliest = testTrip(settings, test.current, "min");
  const latest = testTrip(settings, test.current, "max");
  const testX = x(Math.min(to, Math.max(from, test.current)));

  const decades = [100, 1000, 10_000, 100_000].filter((d) => d >= from && d <= to);
  const minor = [10, 100, 1000, 10_000, 100_000].flatMap((d) => [2, 3, 4, 5, 6, 7, 8, 9].map((m) => m * d)).filter((v) => v > from && v < to);
  const labelled = [...decades, ...minor.filter((v) => /^[25]0*$/.test(String(v)))];
  const at = pickups(settings);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto max-h-[38dvh] w-full [direction:ltr] lg:max-h-none">
      <defs>
        <clipPath id="trip-plot">
          <rect x={BOX.left} y={BOX.top} width={BOX.right - BOX.left} height={BOX.bottom - BOX.top} />
        </clipPath>
        <filter id="trip-glow" x="-20%" y="-20%" width="140%" height="140%" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      <g stroke="#82b4ff">
        {minor.map((v) => (
          <line key={v} x1={x(v)} x2={x(v)} y1={BOX.top} y2={BOX.bottom} strokeOpacity={0.1} />
        ))}
        {decades.map((v) => (
          <line key={v} x1={x(v)} x2={x(v)} y1={BOX.top} y2={BOX.bottom} strokeOpacity={0.34} />
        ))}
        {TIMES.map(([t]) => (
          <line key={t} x1={BOX.left} x2={BOX.right} y1={y(t)} y2={y(t)} strokeOpacity={0.24} />
        ))}
      </g>
      <g className="fill-sky-200 font-mono text-[11px]">
        {TIMES.map(([t, text]) => (
          <text key={t} x={BOX.left - 6} y={y(t) + 4} textAnchor="end">
            {text}
          </text>
        ))}
        {labelled.map((v) => (
          <text key={v} x={x(v)} y={BOX.bottom + 16} textAnchor="middle">
            {amps(v)}
          </text>
        ))}
      </g>
      <text x={(BOX.left + BOX.right) / 2} y={H - 8} textAnchor="middle" className="fill-sky-300 text-[13px] font-bold">
        זרם
      </text>
      <text x={14} y={BOX.top + 10} textAnchor="middle" className="fill-sky-300 text-[13px] font-bold">
        זמן
      </text>

      <g clipPath="url(#trip-plot)">
        {[...band((i, e) => phaseTrip(settings, i, e)), ...band((i, e) => groundTrip(settings, i, e))].map((run, k) => (
          <polygon key={k} points={[...run.low, ...run.high.slice().reverse()].join(" ")} fill={FN_COLOR[run.fn]} fillOpacity={run.fn === "G" ? 0.25 : 0.38} />
        ))}
        {kept &&
          [line(kept, (i) => phaseTrip(kept, i, "mid")), line(kept, (i) => groundTrip(kept, i, "mid"))].map((runs, k) => (
            <polyline key={k} points={runs.flatMap((r) => r.points).join(" ")} fill="none" stroke="#dbe7ff" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
          ))}
        {[...line(settings, earth), ...line(settings, phase)].map((run, k) => (
          <g key={k} fill="none" stroke={FN_COLOR[run.fn]} strokeLinejoin="round" strokeLinecap="round" opacity={dim(run.fn)}>
            <polyline points={run.points.join(" ")} strokeWidth={5} opacity={0.35} filter="url(#trip-glow)" />
            <polyline points={run.points.join(" ")} strokeWidth={3} />
          </g>
        ))}

        <line x1={testX} x2={testX} y1={BOX.top} y2={BOX.bottom} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" />
        {earliest && (
          <g stroke="#fff">
            <line x1={testX} x2={testX} y1={y(earliest.t)} y2={y(latest?.t ?? T_MAX)} strokeWidth={5} strokeLinecap="round" />
            <circle cx={testX} cy={y(testTrip(settings, test.current, "mid")?.t ?? T_MAX)} r={5.5} fill="#0b1630" strokeWidth={2.5} />
          </g>
        )}
      </g>

      {(["L", "S", "I", "G"] as const).map((fn) => {
        const i = at[fn];
        if (i === null || i > to) return null;
        // A mark on the top edge for every pick-up, with the function's letter.
        return (
          <g key={fn} opacity={dim(fn)}>
            <rect x={x(i) - 8} y={0} width={16} height={16} rx={4} fill={FN_COLOR[fn]} />
            <text x={x(i)} y={12.5} textAnchor="middle" className="fill-slate-950 text-[12px] font-extrabold">
              {fn}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
