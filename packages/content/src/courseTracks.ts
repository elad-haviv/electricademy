/**
 * Tracks made of a course app (content/courses/<slug>): every chapter is a module, and its segments, practices and quiz
 * are the lessons. The titles come from the course's own files (apps/web/scripts/course-track-outline.mjs writes
 * courses/<slug>.json), and the lesson itself is the course's screen, so nothing is written twice.
 */
import type { LessonRef, Module } from "./catalog";
import buildingMaintenance from "./courses/building-maintenance.json";
import highVoltage from "./courses/high-voltage.json";

interface Outline {
  version: string;
  chapters: {
    id: number;
    title: string;
    minutes: number;
    objectives: string[];
    /** The document the learner prepares in this chapter for the building or the plant of the course. */
    artifact: string;
    questions: number;
    cards: number;
    segments: { title: string; minutes: number; covers: string[] }[];
    practices: { title: string; type: string; minutes: number }[];
  }[];
}

export const COURSE_OUTLINES = { "building-maintenance": buildingMaintenance, "high-voltage": highVoltage } satisfies Record<string, Outline>;
export type CourseTrackSlug = keyof typeof COURSE_OUTLINES;

/** The first chapter of each part, as in the course. */
const PARTS: Record<CourseTrackSlug, Record<number, string>> = {
  "building-maintenance": { 1: "יסודות", 6: "מערכות הבניין", 12: "תכנון ומשאבים", 16: "ביצוע ובקרה" },
  "high-voltage": { 1: "יסודות ובטיחות", 6: "הציוד", 12: "הגנות", 14: "תפעול בטוח", 16: "אחזקה ותקלות" },
};

const PRACTICE_KINDS: Record<string, string> = {
  scenario: "תרחיש עם החלטות",
  calc: "ניחוש, חישוב והשוואה",
  sorter: "מיון",
  picker: "בחירה מנומקת",
  matrix: "מטריצת סיכון",
  faded: "פתרון צעד אחר צעד",
  board: "לוח עומסים",
  switching: "הדמיית מיתוג על תרשים חד־קווי",
};

/** The module that closes such a track. */
export const FINISH_MODULE = "finish";

export function courseModules(slug: CourseTrackSlug): Module[] {
  const outline: Outline = COURSE_OUTLINES[slug];
  const chapters = outline.chapters.map((c): Module => {
    const segments = c.segments.map((s, i): LessonRef => ({ slug: `s-${i + 1}`, title: s.title, summary: s.covers.join(" · "), minutes: s.minutes }));
    const practices = c.practices.map((p, i): LessonRef => ({ slug: `p-${i + 1}`, title: `תרגול: ${p.title}`, summary: PRACTICE_KINDS[p.type] ?? "תרגול", minutes: p.minutes }));
    // what the chapter's total leaves for its quiz, as the course itself counts it
    const left = c.minutes - [...c.segments, ...c.practices].reduce((n, l) => n + l.minutes, 0);
    const quiz: LessonRef = { slug: "quiz", title: "מבחן הפרק", summary: `10 שאלות מתוך מאגר של ${c.questions}, עם הסבר לכל תשובה.`, minutes: Math.max(12, left) };
    return {
      slug: `ch-${c.id}`,
      label: String(c.id),
      title: c.title,
      description: c.artifact ? `המסמך שמכינים בפרק: ${c.artifact}.` : "",
      objectives: c.objectives,
      part: PARTS[slug][c.id],
      lessons: [...segments, ...practices, quiz],
    };
  });
  return [
    ...chapters,
    {
      slug: FINISH_MODULE,
      title: "מבחן גמר",
      description: "40 שאלות על כל הקורס, על מקום שלא פגשתם בו. המשוב מוצג בסוף, לפי נושא.",
      part: "סיום",
      lessons: [{ slug: "final", title: "מבחן הגמר", summary: "40 שאלות, כ־60 דקות.", minutes: 60 }],
    },
  ];
}
