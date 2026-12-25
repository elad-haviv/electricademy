import { describe, expect, it } from "vitest";
import { parseRange, sniff } from "../mediaTypes";
import { SITE_TEXTS } from "../siteTexts";
import { editKey, isImageSrc, parseKey, VALUE_SCHEMAS } from "./keys";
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
