import { useSyncExternalStore } from "react";

/**
 * Whether the page's lightning moves. One switch for every moving picture of the page, off from the start for those who
 * asked their device for less motion (WCAG 2.2.2, 2.3.3). Kept in memory only: nothing is stored on the device.
 */
let moving: boolean | null = null;
const listeners = new Set<() => void>();

export function isMoving(): boolean {
  return (moving ??= !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function setMoving(on: boolean) {
  moving = on;
  for (const l of listeners) l();
}

export function onMoving(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useMoving = () => useSyncExternalStore(onMoving, isMoving, () => true);
