import type { Plant } from "./plant";

/** Line colours, by source. */
export const SRC: { grid: string; gen: string; bat: string; off: string };
/** Draws the one-line diagram over the whole `w` by `h` canvas. `time` (seconds) moves the dashes. */
export function draw(c: CanvasRenderingContext2D, w: number, h: number, plant: Plant, time?: number): void;
/** The facility on a normal day: on the grid, both halves of the board fed by their own transformer. */
export function normal(): Plant;
