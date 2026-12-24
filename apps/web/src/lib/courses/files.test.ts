import { describe, expect, it } from "vitest";
import { courseCacheControl, courseFile } from "./files";

describe("courseFile", () => {
  it("accepts the files a course app is made of", () => {
    expect(courseFile(["index.html"])).toEqual({ rel: "index.html", type: "text/html; charset=utf-8", page: true });
    expect(courseFile(["content", "ch20.js"])?.type).toBe("text/javascript; charset=utf-8");
    expect(courseFile(["css", "app.css"])?.type).toBe("text/css; charset=utf-8");
    expect(courseFile(["fonts", "heebo-hebrew.woff2"])?.type).toBe("font/woff2");
    expect(courseFile(["icons", "icon-192.png"])?.page).toBe(false);
  });

  it("refuses anything that could leave the course folder or is not a web file", () => {
    for (const bad of [
      undefined,
      [],
      [".."],
      ["..", "..", "lessons", "x.js"],
      ["content", "..", "index.html"],
      ["content", "%2e%2e", "x.js"],
      ["content/ch01.js"],
      ["content\\ch01.js"],
      [".env"],
      ["js", ".hidden.js"],
      ["fonts", "OFL.txt"],
      ["content"],
      ["a", "b", "c", "d.js"],
      ["index.html\u0000.js"],
      ["x".repeat(80) + ".js"],
    ]) {
      expect(courseFile(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe("courseCacheControl", () => {
  it("never lets a shared cache keep a subscriber's file", () => {
    const page = courseFile(["index.html"])!;
    const script = courseFile(["js", "core.js"])!;
    for (const value of [courseCacheControl(page, false), courseCacheControl(script, true), courseCacheControl(script, false)]) {
      expect(value.startsWith("private")).toBe(true);
      expect(value).not.toContain("public");
    }
    expect(courseCacheControl(page, true)).toBe("private, no-cache");
    expect(courseCacheControl(script, true)).toContain("immutable");
  });
});
