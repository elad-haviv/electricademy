import { beforeEach, describe, expect, it, vi } from "vitest";
import { dropTexts, inlineStore, restoreTexts, savedRevision, textChangedElsewhere, textSaved, typeText, type InlineField } from "./inlineStore";

const field = (over: Partial<InlineField> = {}): InlineField => ({ id: "site:tracks.intro#text", label: "תת־כותרת", start: "אחת", live: "אחת", hasDraft: false, state: "none", base: null, revision: 0, ...over });
const pending = () => inlineStore.get().pending.get("site:tracks.intro#text");

describe("texts typed in place", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { location: { pathname: "/tracks" } });
    dropTexts([...inlineStore.get().pending.keys()]);
  });

  it("holds what was typed, and nothing once the text is back as it was", () => {
    typeText(field(), "אחת שתיים");
    expect(pending()).toMatchObject({ text: "אחת שתיים", from: "אחת", path: "/tracks", revision: 0 });
    typeText(field(), "אחת");
    expect(pending()).toBeUndefined();
  });

  it("goes on from the revision it saved, also before the page shows it", () => {
    typeText(field(), "שתיים");
    textSaved(field().id, 5);
    expect(pending()).toBeUndefined();
    expect(savedRevision(field().id)).toBe(5);
    typeText(field(), "שלוש");
    expect(pending()?.revision).toBe(5);
  });

  it("keeps what was typed while the save was running", () => {
    typeText(field({ revision: 20 }), "שתיים");
    typeText(field({ revision: 20 }), "שתיים ועוד");
    textSaved(field().id, 21, "שתיים");
    expect(pending()).toMatchObject({ text: "שתיים ועוד", from: "שתיים", revision: 21 });
  });

  it("keeps the revision that the typing began on when the page is refreshed under it", () => {
    typeText(field({ revision: 30 }), "שתיים");
    typeText(field({ start: "חדש", revision: 32 }), "שתיים!");
    expect(pending()).toMatchObject({ revision: 30, from: "אחת" });
  });

  it("shows what was saved elsewhere before going over it", () => {
    typeText(field({ revision: 40 }), "שלי");
    textChangedElsewhere(field().id, { live: "שלהם", draft: null, revision: 41 });
    expect(pending()).toMatchObject({ text: "שלי", theirs: "באתר עכשיו: שלהם", revision: 41 });
    // the old wording again is a change now
    typeText(field(), "אחת");
    expect(pending()?.text).toBe("אחת");
    textChangedElsewhere(field().id, { live: "שלהם", draft: "חדשה", revision: 42 });
    expect(pending()?.theirs).toBe("טיוטה חדשה יותר: חדשה");
  });

  it("brings back what was cancelled", () => {
    typeText(field({ revision: 50 }), "שתיים");
    const dropped = new Map(inlineStore.get().pending);
    dropTexts(dropped.keys());
    expect(pending()).toBeUndefined();
    restoreTexts(dropped);
    expect(pending()?.text).toBe("שתיים");
  });
});
