"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Marks the learner makes, kept in this browser. Every component showing the same key changes together. */
const memory = new Map<string, string>();
const listeners = new Set<() => void>();

export function readStored(key: string): string | null {
  const held = memory.get(key);
  if (held !== undefined) return held;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function subscribeStored(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStored<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const value = useSyncExternalStore(
    subscribeStored,
    () => readStored(key),
    () => null,
  );
  const set = useCallback(
    (v: T) => {
      memory.set(key, v);
      try {
        window.localStorage.setItem(key, v);
      } catch {
        /* storage unavailable: the mark lives for this visit only */
      }
      for (const l of listeners) l();
    },
    [key],
  );
  return [(value ?? initial) as T, set];
}

/** A set of ticked items stored under one key. */
export function useTicks(key: string): [ReadonlySet<string>, (id: string) => void] {
  const [stored, setStored] = useStored<string>(key, "");
  const ticked = new Set(stored ? stored.split(",") : []);
  return [
    ticked,
    (id) => {
      const next = new Set(ticked);
      if (!next.delete(id)) next.add(id);
      setStored([...next].join(","));
    },
  ];
}
