import { describe, expect, it } from "vitest";
import { clock, parseVideoFile, parseVideoInfo } from "./videoFiles";

describe("video files", () => {
  it("knows the files of a lesson and of a unit", () => {
    expect(parseVideoFile("mep-supervision", "role", "who-is-who.mp4")).toEqual({ lesson: "who-is-who", ext: "mp4" });
    expect(parseVideoFile("building-maintenance", "ch-3", "s-2.vtt")).toEqual({ lesson: "s-2", ext: "vtt" });
    expect(parseVideoFile("x", "y", "_unit.mp4")).toEqual({ lesson: "_unit", ext: "mp4" });
  });
  it("lets nothing else become a path", () => {
    for (const [t, m, f] of [
      ["..", "role", "a.mp4"],
      ["x", "..", "a.mp4"],
      ["x", "y", "../a.mp4"],
      ["x", "y", "a.mp4.part"],
      ["x", "y", "a.sh"],
      ["x", "y", "a.constructor"],
      ["x", "y", ".mp4"],
      ["x", "y", "_unit.json"],
      ["x/z", "y", "a.mp4"],
      ["x", "y", "a\u0000.mp4"],
    ])
      expect(parseVideoFile(t!, m!, f!), `${t}/${m}/${f}`).toBeNull();
  });
  it("reads the length and the chapters, and survives a broken file", () => {
    expect(parseVideoInfo('{"duration":12.5,"chapters":[{"t":0,"title":"א"},{"t":"3"}]}')).toEqual({ duration: 12.5, chapters: [{ t: 0, title: "א" }] });
    expect(parseVideoInfo('{"duration":9}')).toEqual({ duration: 9, chapters: [] });
    for (const bad of ["", "{", "null", "{}", '{"duration":0}']) expect(parseVideoInfo(bad)).toBeNull();
  });
  it("writes times as a clock", () => {
    expect([clock(7), clock(187.28), clock(3661)]).toEqual(["0:07", "3:07", "1:01:01"]);
  });
});
