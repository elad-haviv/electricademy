import { describe, expect, it } from "vitest";
import {
  allLessonPaths,
  countReadyLessons,
  extractRegQuotes,
  FINAL_PROJECT_TRACK,
  getArticle,
  getLesson,
  getLessonMinutes,
  getTrack,
  hasLesson,
  legislationHasQuote,
  quoteParagraphs,
  lessonNeighbours,
  extractInterpretationQuotes,
  interpretationHasQuote,
  isLessonPublic,
  isPublic,
  legislationTitle,
  listArticles,
  requiredFeature,
  TRACKS,
  type Track,
} from "./index";
import { SPECIALIST_TRACKS } from "./specialistTracks";

describe("catalog", () => {
  it("has unique lesson paths", () => {
    const paths = allLessonPaths();
    expect(new Set(paths).size).toBe(paths.length);
  });
  it("uses url-safe slugs", () => {
    for (const p of allLessonPaths()) expect(p).toMatch(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/);
    expect(TRACKS.length).toBeGreaterThan(0);
  });
});

describe("the way from one lesson to the next", () => {
  const written = getTrack("airfield-lighting-maintenance")!;
  const [first, second] = written.modules;
  it("goes on to the next module after the last lesson of a module, and back", () => {
    const last = first!.lessons.at(-1)!;
    const on = lessonNeighbours(written, first!.slug, last.slug, true);
    expect([on.next?.module.slug, on.next?.lesson.slug]).toEqual([second!.slug, second!.lessons[0]!.slug]);
    const back = lessonNeighbours(written, second!.slug, second!.lessons[0]!.slug, true);
    expect([back.previous?.module.slug, back.previous?.lesson.slug]).toEqual([first!.slug, last.slug]);
  });
  it("ends with the track", () => {
    const m = written.modules.at(-1)!;
    const end = lessonNeighbours(written, m.slug, m.lessons.at(-1)!.slug, true);
    expect(end.next).toBeUndefined();
    expect(end.moreToCome).toBe(false);
    expect(lessonNeighbours(written, first!.slug, first!.lessons[0]!.slug, true).previous).toBeUndefined();
  });
  it("passes over lessons that are held back or not written", () => {
    const [a, b, c] = first!.lessons;
    const track: Track = { ...written, public: true, modules: [{ ...first!, lessons: [a!, { ...b!, public: false }, { ...b!, slug: "not-written" }, c!] }] };
    expect(lessonNeighbours(track, first!.slug, a!.slug).next?.lesson.slug).toBe(c!.slug);
    expect(lessonNeighbours(track, first!.slug, c!.slug).previous?.lesson.slug).toBe(a!.slug);
    expect(lessonNeighbours(track, first!.slug, a!.slug, true).next?.lesson.slug).toBe(b!.slug);
    const unfinished: Track = { ...track, modules: [{ ...first!, lessons: [a!, { ...b!, slug: "not-written" }] }] };
    expect(lessonNeighbours(unfinished, first!.slug, a!.slug)).toMatchObject({ next: undefined, moreToCome: true });
  });
});

describe("syllabi of the tracks being written", () => {
  const tracks = TRACKS.filter((t) => t.slug !== FINAL_PROJECT_TRACK);
  it("says what every lesson covers", () => {
    for (const t of tracks) for (const m of t.modules) for (const l of m.lessons) expect(l.summary, `${t.slug}/${m.slug}/${l.slug}`).toBeTruthy();
  });
  it("lists every written lesson, under the title it was written with", () => {
    const paths = new Set(allLessonPaths());
    for (const slug of ["ohms-law", "power", "voltage-drop"]) expect(paths.has(`basics/circuits/${slug}`), slug).toBe(true);
    for (const t of tracks) for (const m of t.modules) for (const l of m.lessons) {
      const written = getLesson(t.slug, m.slug, l.slug);
      if (written) expect(l.title).toBe(written.frontmatter.title);
    }
  });
  it("holds the 26 lessons of the shock-protection syllabus, not yet public", () => {
    const track = getTrack("shock-protection")!;
    expect(track.modules.map((m) => m.lessons.length)).toEqual([3, 5, 8, 6, 4]);
    expect(isPublic(track)).toBe(false);
  });
  it("holds the 20 specialist tracks, none of them public", () => {
    expect(SPECIALIST_TRACKS).toHaveLength(25);
    for (const t of SPECIALIST_TRACKS) {
      expect(getTrack(t.slug), t.slug).toBe(t);
      expect(isPublic(t), t.slug).toBe(false);
      expect(new Set(t.modules.map((m) => m.slug)).size, t.slug).toBe(t.modules.length);
    }
  });
  it("counts only what is written and open", () => {
    const basics = getTrack("basics")!;
    expect(countReadyLessons(basics)).toBe(3);
    expect(countReadyLessons({ ...basics, public: undefined })).toBe(0);
    expect(countReadyLessons({ ...basics, public: undefined }, true)).toBe(3);
  });
});

describe("public or not", () => {
  it("publishes only on an explicit true", () => {
    expect(isPublic({ public: true })).toBe(true);
    expect(isPublic({ public: false })).toBe(false);
    expect(isPublic({})).toBe(false);
    expect(isPublic({ public: "true" as unknown as boolean })).toBe(false);
  });
  it("holds back one lesson, one unit or a whole track", () => {
    const track = getTrack("basics")!;
    const unit = track.modules[0]!;
    const lesson = unit.lessons[0]!;
    expect(isLessonPublic(track, unit, lesson)).toBe(true);
    expect(isLessonPublic(track, unit, { ...lesson, public: false })).toBe(false);
    expect(isLessonPublic(track, { ...unit, public: false }, lesson)).toBe(false);
    expect(isLessonPublic({ ...track, public: undefined }, unit, lesson)).toBe(false);
  });
  it("carries the flag from an article's frontmatter to the list and the article", () => {
    const listed = listArticles().find((a) => a.slug === "why-power-factor-matters")!;
    expect(isPublic(listed)).toBe(true);
    expect(isPublic(getArticle(listed.slug)!.meta)).toBe(true);
  });
});

describe("tracks made of a course", () => {
  const tracks = TRACKS.filter((t) => t.course);
  it("have a lesson for every segment, practice and quiz of the course, and the final exam", () => {
    expect(Object.fromEntries(tracks.map((t) => [t.slug, [t.modules.length, t.modules.flatMap((m) => m.lessons).length]]))).toEqual({
      "building-maintenance": [21, 160],
      "high-voltage": [19, 144],
    });
  });
  it("count as written, with the length of every lesson, and need Pro", () => {
    for (const t of tracks) {
      const all = t.modules.flatMap((m) => m.lessons.map((l) => getLessonMinutes(t.slug, m.slug, l.slug)));
      expect(countReadyLessons(t, true)).toBe(all.length);
      for (const minutes of all) expect(minutes).toBeGreaterThan(0);
      for (const m of t.modules) expect(requiredFeature(t, m)).toBe("lessons.advanced");
    }
    expect(hasLesson("high-voltage", "ch-14", "s-99")).toBe(false);
  });
});

describe("files", () => {
  it("loads a sample lesson with frontmatter", () => {
    const lesson = getLesson("basics", "circuits", "ohms-law");
    expect(lesson?.frontmatter.title).toBeTruthy();
    expect(lesson?.body.length).toBeGreaterThan(100);
  });
  it("reads lesson minutes, null when the lesson isn't written", () => {
    expect(getLessonMinutes("basics", "circuits", "ohms-law")).toBeGreaterThan(0);
    expect(getLessonMinutes("basics", "circuits", "series-parallel")).toBeNull();
  });
  it("parses the frontmatter of every written lesson", () => {
    for (const p of allLessonPaths()) {
      const [t, m, l] = p.split("/") as [string, string, string];
      if (!hasLesson(t, m, l)) continue;
      if (getTrack(t)?.course) continue; // a screen of a course app
      const lesson = getLesson(t, m, l);
      expect(lesson?.frontmatter.title, p).toBeTruthy();
      expect(lesson?.frontmatter.minutes, p).toBeGreaterThan(0);
    }
  });
  it("rejects path traversal", () => {
    expect(getLesson("..", "circuits", "ohms-law")).toBeNull();
    expect(getArticle("../secrets")).toBeNull();
  });
  it("lists articles newest first", () => {
    const articles = listArticles();
    expect(articles.length).toBeGreaterThan(0);
    const dates = articles.map((a) => a.date);
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("final-project course", () => {
  const track = getTrack(FINAL_PROJECT_TRACK)!;
  it("has 15 core units and 4 extension units, each with a deliverable", () => {
    expect(track.modules).toHaveLength(19);
    expect(track.modules.filter((m) => m.slug.startsWith("ext-"))).toHaveLength(4);
    for (const m of track.modules) expect(m.deliverable, m.slug).toBeTruthy();
  });
  it("opens units 0 and 1 to signed-in users and sells the rest", () => {
    const open = track.modules.filter((m) => requiredFeature(track, m) === "final_project.preview").map((m) => m.label);
    expect(open).toEqual(["0", "1"]);
    expect(requiredFeature(track, track.modules[7])).toBe("final_project");
    expect(requiredFeature(getTrack("basics")!)).toBe("lessons.basic");
    expect(requiredFeature(getTrack("technician")!)).toBe("lessons.advanced");
  });
});

describe("regulation quotes", () => {
  it("accepts a verbatim quote and rejects a paraphrase", () => {
    const exact = "מפל המתח המרבי בין הדקי הצרכן לבין נקודת צריכה כלשהי במיתקן הצרכן לא יעלה על 3% מהמתח הנומינלי של הרשת.";
    expect(legislationHasQuote("final-circuits", exact)).toBe(true);
    expect(legislationHasQuote("final-circuits", exact.replace("3%", "4%"))).toBe(false);
    expect(legislationHasQuote("final-circuits", "מפל המתח המותר הוא 3%")).toBe(false);
    expect(legislationHasQuote("no-such-document", exact)).toBe(false);
  });
  it("reads the official title of a document", () => {
    expect(legislationTitle("final-circuits")).toBe('תקנות החשמל (מעגלים סופיים הניזונים במתח עד 1000 וולט), התשמ"ה-1984');
  });
  it("extracts quotes from MDX", () => {
    const found = extractRegQuotes(
      String.raw`text <RegQuote doc="final-circuits" section="2" quote="א ב ג" /> more <RegQuote quote={"ד \"ה\" ו"} doc='licenses' />`,
    );
    expect(found).toEqual([
      { doc: "final-circuits", quote: "א ב ג" },
      { doc: "licenses", quote: 'ד "ה" ו' },
    ]);
  });
  it("every regulation quoted in a lesson or an article appears word for word in the legislation library", () => {
    const lessons = allLessonPaths().map((p) => {
      const [t, m, l] = p.split("/") as [string, string, string];
      return { p, body: getLesson(t, m, l)?.body };
    });
    const articles = listArticles().map((a) => ({ p: `articles/${a.slug}`, body: getArticle(a.slug)?.body }));
    for (const { p, body } of [...lessons, ...articles]) {
      if (!body) continue;
      for (const q of extractInterpretationQuotes(body)) {
        expect(q.quotes.length, `${p}: InterpretationQuote without quotes`).toBeGreaterThan(0);
        for (const text of q.quotes) expect(interpretationHasQuote(q.id, text), `${p}: quote not found in ${q.id}: ${text.slice(0, 60)}`).toBe(true);
      }
      for (const q of extractRegQuotes(body)) {
        expect(q.doc, `${p}: RegQuote without doc`).toBeTruthy();
        expect(quoteParagraphs(q.doc, q.quote), `${p}: quote not found in ${q.doc}: ${q.quote.slice(0, 60)}`).toBeTruthy();
      }
    }
  });
});

/**
 * Lessons that opened to visitors from the repository. A new lesson starts with `public: false`, and the owner
 * publishes it from the site: add a line here only when they asked to open one in the code.
 */
const OPEN_LESSONS = [
  "basics/circuits/ohms-law",
  "basics/circuits/power",
  "basics/circuits/voltage-drop",
  "final-project/loads/product",
  "final-project/loads/hard-case",
  "final-project/loads/own-project",
  "final-project/loads/review",
  "final-project/single-line/product",
  "final-project/circuit-card/voltage-drop-rule",
  "final-project/circuit-card/hard-case-voltage-drop",
];

it("opens no new lesson to visitors by itself", () => {
  const open = TRACKS.flatMap((t) => t.modules.flatMap((m) => m.lessons.filter((l) => isLessonPublic(t, m, l) && hasLesson(t.slug, m.slug, l.slug)).map((l) => `${t.slug}/${m.slug}/${l.slug}`)));
  expect(open.filter((path) => !OPEN_LESSONS.includes(path))).toEqual([]);
});
