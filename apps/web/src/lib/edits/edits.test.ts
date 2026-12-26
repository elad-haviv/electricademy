import { describe, expect, it } from "vitest";
import { parseRange, sniff } from "../mediaTypes";
import { SITE_TEXTS } from "../siteTexts";
import { categoryKey, editKey, headingKey, isImageSrc, isNamed, parseCategoryKey, parseHeadingKey, parseKey, PRICE_TAG, VALUE_SCHEMAS, valueSchema } from "./keys";
import { applyOrder, resolveField } from "./resolve";

describe("an owner's change over the repository", () => {
  const edit = (value: unknown, base: unknown) => ({ value, base });
  it("shows the owner's version, and says when the repository moved on", () => {
    expect(resolveField(undefined, "א")).toEqual({ value: "א", state: "none" });
    expect(resolveField(edit(null, null), "א")).toEqual({ value: "א", state: "none" });
    expect(resolveField(edit("ב", "א"), "א")).toEqual({ value: "ב", state: "active" });
    expect(resolveField(edit("ב", "א"), "ב")).toEqual({ value: "ב", state: "merged" });
    expect(resolveField(edit("ב", "א"), "ג")).toEqual({ value: "ב", state: "conflict" });
  });
  it("hides when the two disagree about publicity", () => {
    expect(resolveField(edit(true, false), false).value).toBe(true);
    expect(resolveField(edit(false, true), true).value).toBe(false);
    // the owner published, and the repository changed twice since: nothing opens by itself
    expect(resolveField({ value: true, base: true }, false)).toEqual({ value: false, state: "conflict" });
    expect(resolveField({ value: false, base: false }, true)).toEqual({ value: false, state: "conflict" });
  });
});

describe("the owner's order", () => {
  const items = ["a", "b", "c", "d"].map((slug) => ({ slug }));
  const slugs = (order?: string[]) => applyOrder(items, order).map((i) => i.slug).join("");
  it("keeps every item once", () => {
    expect(slugs()).toBe("abcd");
    expect(slugs(["d", "c", "b", "a"])).toBe("dcba");
    expect(slugs(["d", "gone", "a", "a", "b"])).toBe("dabc");
    expect(slugs(["c", "b", "d"])).toBe("acbd");
  });
});

describe("keys and values", () => {
  it("knows only what can be edited", () => {
    expect(parseKey(editKey("lesson", "basics/circuits/ohms-law", "title"))).toEqual({ kind: "lesson", id: "basics/circuits/ohms-law", field: "title" });
    for (const bad of ["lesson:basics#title", "track:basics#body", "track:../x#title", "track:a/b#title", "user:1#role", "site:nope#text", "track:A#title", "site:constructor#text"]) {
      expect(parseKey(bad), bad).toBeNull();
    }
    for (const id of Object.keys(SITE_TEXTS)) expect(parseKey(`site:${id}#text`), id).not.toBeNull();
  });
  it("takes pictures only from the site itself", () => {
    expect(isImageSrc("/images/tracks/basics.webp")).toBe(true);
    expect(isImageSrc("/media/3b241101-e2bb-4255-8caf-4136c566a962")).toBe(true);
    for (const bad of ["https://x.example/a.png", "//x.example/a.png", "/images/../../x.png", "/api/x.png", "javascript:alert(1)"]) expect(isImageSrc(bad), bad).toBe(false);
  });
  it("takes only the address of a website where a link needs one", () => {
    const address = valueSchema({ kind: "site", id: "flow-engine.app-url", field: "text" });
    expect(address.parse(SITE_TEXTS["flow-engine.app-url"].text)).toBe(SITE_TEXTS["flow-engine.app-url"].text);
    expect(address.parse(" flow.example.com/app ")).toBe("https://flow.example.com/app");
    for (const bad of ["", "javascript:alert(1)", "data:text/html,x", "mailto:a@b.co", "https://", "כתובת חדשה"]) expect(address.safeParse(bad).success, bad).toBe(false);
    expect(valueSchema({ kind: "site", id: "flow-engine.title", field: "text" })).toBe(VALUE_SCHEMAS.text);
  });
  it("refuses an empty name and cleans spaces", () => {
    expect(VALUE_SCHEMAS.title.safeParse("  ").success).toBe(false);
    expect(VALUE_SCHEMAS.title.parse(" חוק \n אוהם ")).toBe("חוק אוהם");
    expect(VALUE_SCHEMAS.title.safeParse("x".repeat(161)).success).toBe(false);
  });
});

describe("uploaded files", () => {
  const file = (start: string) => Buffer.concat([Buffer.from(start, "latin1"), Buffer.alloc(40)]);
  it("reads the type from the bytes", () => {
    expect(sniff(file("%PDF-1.7"))?.mime).toBe("application/pdf");
    expect(sniff(file("\0\0\0\x20ftypisom"))?.mime).toBe("video/mp4");
    expect(sniff(file("\xff\xd8\xff\xe0"))?.mime).toBe("image/jpeg");
    for (const bad of ["<svg xmlns=", "<!doctype html>", "MZ", "GIF89a", ""]) expect(sniff(file(bad)), bad).toBeNull();
  });
  it("answers a player's request for a part of a video", () => {
    expect(parseRange(null, 100)).toBeNull();
    expect(parseRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=10-19", 100)).toEqual({ start: 10, end: 19 });
    expect(parseRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=100-", 100)).toBe("bad");
  });
});

describe("tags, pictures and names", () => {
  it("keeps a typed tag from saying who may enter", () => {
    const { tags } = VALUE_SCHEMAS;
    expect(tags.safeParse([PRICE_TAG, " מבוקש "]).data).toEqual([PRICE_TAG, "מבוקש"]);
    for (const bad of [["Pro"], [" חינם "], ["א", "א"], [""], ["א".repeat(31)]]) expect(tags.safeParse(bad).success, String(bad)).toBe(false);
    expect(VALUE_SCHEMAS.tier.safeParse("gold").success).toBe(false);
  });
  it("takes a picture of the site or none", () => {
    expect(VALUE_SCHEMAS.image.safeParse("").success).toBe(true);
    expect(VALUE_SCHEMAS.image.safeParse("https://example.com/a.png").success).toBe(false);
    expect(parseKey("banner:license-exam#image")).toEqual({ kind: "banner", id: "license-exam", field: "image" });
    expect(parseKey("banner:nowhere#image")).toBeNull();
  });
  it("tells names that are part of something larger from stored edits", () => {
    const heading = headingKey("lesson", "basics/circuits/ohms-law", 12);
    expect(parseHeadingKey(heading)).toEqual({ kind: "lesson", id: "basics/circuits/ohms-law", index: 12 });
    expect(parseCategoryKey(categoryKey("tracks", "studies"))).toEqual({ kind: "tracks", id: "studies" });
    for (const key of [heading, categoryKey("tracks", "studies")]) {
      expect(isNamed(key)).toBe(true);
      expect(parseKey(key)).toBeNull();
    }
    expect(isNamed(editKey("track", "basics", "title"))).toBe(false);
  });
});
