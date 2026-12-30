import { expect, it } from "vitest";
import { TRACKS } from "@electricademy/content";
import { byDay } from "./trackOrder";

const items = [
  { slug: "a", created: "2026-12-24T23:30:00+02:00" },
  { slug: "b", created: "2026-12-25T00:30:00+02:00" },
  { slug: "c", created: "2026-12-25T10:00:00+02:00" },
  { slug: "d", created: "2026-12-25T10:00:00+02:00" },
];
const shape = (order: "new" | "old") => byDay(items, order).map((g) => [g.id, g.items.map((i) => i.slug).join("")]);

it("groups by the day in Israel, from the newest or from the oldest", () => {
  expect(shape("new")).toEqual([["2026-12-25", "cdb"], ["2026-12-24", "a"]]);
  expect(shape("old")).toEqual([["2026-12-24", "a"], ["2026-12-25", "bcd"]]);
});

it("every track has a real time of creation, not in the future", () => {
  for (const t of TRACKS) expect(Date.parse(t.created), t.slug).toBeLessThanOrEqual(Date.now());
});
