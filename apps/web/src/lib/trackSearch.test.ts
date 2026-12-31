import { expect, it } from "vitest";
import { searchTrack } from "./trackSearch";

const track = {
  title: 'הנדסאי מה"ט',
  audience: "סטודנטים",
  description: "מערכות אל-פסק ולוחות",
  modules: [{ title: "הארקות", lessons: [{ title: "לולאת התקלה בלוח" }] }],
};

it("finds words of the track itself, however they are typed", () => {
  for (const q of ["", "  ", "מהט", "מה״ט", "אל פסק", "לוחות סטודנטים"]) expect(searchTrack(track, q), q).toEqual({});
});

it("says which unit or lesson was found", () => {
  expect(searchTrack(track, "הארק")).toEqual({ where: "הארקות" });
  expect(searchTrack(track, "תקלה לולאת")).toEqual({ where: "לולאת התקלה בלוח" });
});

it("does not join words from different places", () => {
  expect(searchTrack(track, "הארקות תקלה")).toBeNull();
  expect(searchTrack(track, "גנרטור")).toBeNull();
});
