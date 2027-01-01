import { useSyncExternalStore } from "react";

/**
 * Whether the page's lightning moves. One switch for every moving picture of the page, off from the start for those who
 * asked their device for less motion (WCAG 2.2.2, 2.3.3). Kept in memory only: nothing is stored on the device.
 */
let moving: boolean | null = null;
/** The visitor used the button, and that wins over the device's setting. */
let chosen = false;
const listeners = new Set<() => void>();

export function isMoving(): boolean {
  if (moving === null) {
    const less = window.matchMedia("(prefers-reduced-motion: reduce)");
    moving = !less.matches;
    less.addEventListener("change", () => {
      if (!chosen) set(!less.matches);
    });
  }
  return moving;
}

function set(on: boolean) {
  moving = on;
  // what moves by CSS alone stops with it (globals.css)
  document.documentElement.toggleAttribute("data-still", !on);
  for (const l of listeners) l();
}

export function setMoving(on: boolean) {
  chosen = true;
  set(on);
}

export function onMoving(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useMoving = () => useSyncExternalStore(onMoving, isMoving, () => true);
