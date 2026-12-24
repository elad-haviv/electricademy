import { assertPositive } from "./validate";

/** Copper busbars of a board: forces, stress, heating and natural frequency during a short circuit. */

export interface BusbarInput {
  /** Width and thickness of one bar (mm); its wide face looks at the next phase. */
  width: number;
  thickness: number;
  /** Bars per phase, one thickness apart. */
  bars: 1 | 2;
  /** Distance between phases (mm). */
  spacing: number;
  /** Distance between supports (m). */
  supports: number;
  /** Peak short-circuit current (kA). */
  peakKa: number;
  /** Short-time current (kA) and its duration (s). */
  shortTimeKa: number;
  seconds: number;
}

export function busbarCheck(i: BusbarInput) {
  for (const [k, v] of Object.entries(i)) assertPositive(v as number, k);
  const a = i.spacing / 1000;
  const force = (0.2 * (Math.sqrt(3) / 2) * i.peakKa ** 2 * i.supports) / a;
  // The wide faces of neighbouring phases look at each other, so a bar bends across its thickness.
  const w = (i.width * i.thickness ** 2) / 6;
  const main = (force * i.supports * 1000) / 12 / (w * i.bars);
  let sub = 0;
  if (i.bars === 2) {
    // The two bars of a phase attract each other between the support and one spacer at mid-span.
    const span = i.supports / 2;
    const f = (0.2 * (i.peakKa / 2) ** 2 * span) / ((2 * i.thickness) / 1000);
    sub = (f * span * 1000) / 12 / w;
  }
  const area = i.width * i.thickness;
  const inertia = (i.width * i.thickness ** 3) / 12 / 1e12;
  const mass = (area / 1e6) * 8900;
  const frequency = (3.56 / i.supports ** 2) * Math.sqrt((110e9 * inertia) / mass);
  return { force, stress: main + sub, mainStress: main, subStress: sub, minSection: (i.shortTimeKa * 1000 * Math.sqrt(i.seconds)) / 148, section: area * i.bars, frequency };
}

/** Is a natural frequency within 20% of twice the 50 Hz supply, where the force excites the bars? */
export const nearResonance = (frequency: number): boolean => frequency >= 80 && frequency <= 120;
