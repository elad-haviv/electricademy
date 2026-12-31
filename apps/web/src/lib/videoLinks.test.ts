import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readVideoLink, videoLink } from "./videoLinks";

const NOW = Date.UTC(2026, 11, 31, 5);
const HOUR = 3_600_000;
const parts = (link: string) => link.replace("/api/videos/", "").split("/");

describe("signed video links", () => {
  beforeEach(() => vi.stubEnv("VIDEO_UPLOAD_TOKEN", "a".repeat(40)));
  afterEach(() => vi.unstubAllEnvs());

  it("opens the file it was made for, for at least a day", () => {
    const link = parts(videoLink("mep-supervision", "role", "_unit.mp4", NOW));
    expect(readVideoLink(link, NOW)).toEqual({ track: "mep-supervision", module: "role", file: "_unit.mp4", ext: "mp4" });
    expect(readVideoLink(link, NOW + 24 * HOUR)).not.toBeNull();
    expect(readVideoLink(link, NOW + 49 * HOUR)).toBeNull();
  });
  it("does not look like a file that Cloudflare keeps", () => {
    for (const file of ["_unit.mp4", "a.mp4", "a.jpg"]) expect(videoLink("x", "y", file, NOW).split("/").at(-1)).not.toContain(".");
  });
  it("stays the same during a day", () => {
    expect(videoLink("x", "y", "a.mp4", NOW)).toBe(videoLink("x", "y", "a.mp4", NOW + 6 * HOUR));
  });
  it("opens nothing else", () => {
    const [pass, ...file] = parts(videoLink("x", "y", "a.mp4", NOW));
    expect(readVideoLink([pass!, "x", "y", "b", "mp4"], NOW)).toBeNull();
    expect(readVideoLink([pass!, "x", "..", "a", "mp4"], NOW)).toBeNull();
    expect(readVideoLink([pass!, ...file, "more"], NOW)).toBeNull();
    expect(readVideoLink([pass!.replace(/^\d+/, "99999999999"), ...file], NOW)).toBeNull();
    expect(readVideoLink([`${pass!.split(".")[0]}.${"A".repeat(43)}`, ...file], NOW)).toBeNull();
    expect(readVideoLink(["", ...file], NOW)).toBeNull();
    vi.stubEnv("VIDEO_UPLOAD_TOKEN", "b".repeat(40));
    expect(readVideoLink([pass!, ...file], NOW)).toBeNull();
  });
  it("opens nothing without a secret", () => {
    vi.stubEnv("VIDEO_UPLOAD_TOKEN", "");
    vi.stubEnv("AUTH_SECRET", "");
    expect(readVideoLink(parts(videoLink("x", "y", "a.mp4", NOW)), NOW)).toBeNull();
  });
});
