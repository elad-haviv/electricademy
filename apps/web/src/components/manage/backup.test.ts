import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearBackup, openBackups, sameText, writeBackup } from "./backup";

const doc = (...texts: string[]) => ({ type: "doc", content: texts.map((text) => ({ type: "paragraph", ...(text && { content: [{ type: "text", text }] }) })) });

describe("unsaved changes in this browser", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const kept = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("does not take an empty line at the end for a change", () => {
    expect(sameText(doc("א"), doc("א", ""))).toBe(true);
    expect(sameText(doc("א"), doc("", "א"))).toBe(false);
  });

  it("goes on from changes of the same version", () => {
    writeBackup("a", { doc: doc("א"), base: "x", revision: 1 });
    expect(openBackups("a", 1, "x")).toMatchObject({ current: { doc: doc("א") }, older: null });
  });

  it("puts changes of another version aside, and new typing does not replace them", () => {
    writeBackup("a", { doc: doc("ישן"), base: "x", revision: 1 });
    expect(openBackups("a", 2, "x").current).toBeNull();
    vi.advanceTimersByTime(1000);
    writeBackup("a", { doc: doc("חדש"), base: "x", revision: 2 });
    const { current, older } = openBackups("a", 2, "x");
    expect([current?.doc, older?.doc]).toEqual([doc("חדש"), doc("ישן")]);
    // the same revision, but the page itself changed in the repository
    expect(openBackups("a", 2, "y")).toMatchObject({ current: null, older: { doc: doc("חדש") } });
    clearBackup(openBackups("a", 2, "y").older!.key);
    expect(openBackups("a", 2, "y").older?.doc).toEqual(doc("ישן"));
  });
});
