import type { Plant } from "./plant";

type Point = [number, number, number];

/** A camera stop: where the camera stands, what it looks at, and the names shown beside the equipment. */
export interface Stop {
  p: Point;
  t: Point;
  /** The voltage (kV) whose shade of blue lights the edges. */
  rim: number;
  li?: [number, number, number, number][];
  l?: [string, number, number, number][];
}

export interface World {
  STOPS: Record<string, Stop>;
  useBloom: boolean;
  size(w: number, h: number): void;
  /** Pixels drawn per CSS pixel. */
  quality(dpr: number): void;
  /** Moves the subject sideways and up, as a part of the frame, to leave room for text. */
  shift(x: number, y: number): void;
  /** Lights and hides what belongs to one stop. */
  stop(key: string): void;
  /** Travels along a list of stops: index + fraction. */
  go(keys: readonly string[], f: number, drift?: number): void;
  view(stop: Stop, yaw?: number, pitch?: number): void;
  orbit(stop: Stop, yaw: number, pitch: number): void;
  /** Shows the state of the facility: lit conductors, turning fans and pumps, the control room's wall. */
  sys(plant: Plant): void;
  /** The needle of the synchroscope, in radians from 12 o'clock. */
  sync(angle: number, on: boolean): void;
  project(x: number, y: number, z: number): [number, number, boolean];
  /** No movement at all: for reduced motion and for the pause button. */
  still(on: boolean): void;
  render(time: number): void;
  dispose(): void;
}

/** Built in parts, over several frames. */
export function createWorld(canvas: HTMLCanvasElement, opt: { still?: boolean; dpr?: number; samples?: number; keep?: boolean }): Promise<World>;
