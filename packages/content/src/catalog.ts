/**
 * The learning catalog: tracks → modules → lessons.
 * Lesson bodies live in /content/lessons/<track>/<module>/<lesson>.mdx.
 * A lesson listed here without an MDX file is shown as "coming soon".
 * A track is shown to everyone only with `public: true`; a new one starts without it.
 */
import { courseModules, type CourseTrackSlug } from "./courseTracks";
import { ACADEMIC_MODULES, BAGRUT_MODULES, BASICS_MODULES, LICENSING_MODULES, PROFESSIONALS_MODULES, SHOCK_PROTECTION_MODULES, TECHNICIAN_MODULES } from "./syllabi";
import { SPECIALIST_TRACKS } from "./specialistTracks";
import { isPublic, type Publishable } from "./visibility";

export type Tier = "free" | "pro";

export interface LessonRef {
  slug: string;
  title: string;
  /** One line on what the lesson covers, shown while it is still "coming soon". */
  summary?: string;
  /** Heading above this lesson: it opens a chapter inside a long module. */
  chapter?: string;
  /** Length of a lesson that has no MDX file: one that is a screen of a course app (`Track.course`). */
  minutes?: number;
  /**
   * false = written, but only admins see it; visitors see "coming soon", as for a lesson with no file.
   * Left out = public whenever the track is. The owner can change it from the site (true = published there).
   */
  public?: boolean;
}

export interface Module {
  slug: string;
  title: string;
  description: string;
  lessons: LessonRef[];
  /** false = the whole unit is held back, like `public` of a lesson. */
  public?: boolean;
  /** Shown instead of the running number, e.g. "0" for an opening unit or "א" for an extension unit. */
  label?: string;
  /** In a paid track: open to every signed-in user. */
  preview?: boolean;
  /** What the learner adds to their own work in this module (the final-project course: a chapter of the book). */
  deliverable?: string;
  /** Heading above this module: it opens a part of the track. */
  part?: string;
  /** What the learner can do at its end, shown as a list. */
  objectives?: string[];
}

/** Gated features a lesson can require; the rules live in @electricademy/auth (FEATURE_RULES). */
export type LessonFeature = "lessons.basic" | "lessons.advanced" | "final_project" | "final_project.preview";

export interface Track extends Publishable {
  slug: string;
  /** When the track, or the course it is made of, was first added to the site: ISO with the offset. /tracks sorts by it. */
  created: string;
  title: string;
  audience: string;
  description: string;
  icon: string;
  /** 3D cover render under apps/web/public. */
  image: string;
  tier: Tier;
  /** Feature that unlocks the track's lessons when it is not simply the tier's (a course sold on its own). */
  feature?: LessonFeature;
  /**
   * The track is made of this course app (content/courses/<slug>): its lessons are the course's own screens and its
   * progress is the course's progress. See docs/ARCHITECTURE.md, "Tracks made of a course".
   */
  course?: CourseTrackSlug;
  modules: Module[];
}

/** The four fixed lessons of a unit in the final-project course. */
const UNIT_LESSONS: LessonRef[] = [
  { slug: "product", title: "התוצר והדוגמה" },
  { slug: "hard-case", title: "המקרה הקשה" },
  { slug: "own-project", title: "הפרויקט שלך" },
  { slug: "review", title: "ביקורת לפני הגשה" },
];

function unit(label: string, slug: string, title: string, deliverable: string, extra: Partial<Module> = {}): Module {
  return { slug, title, description: deliverable, deliverable, label, lessons: UNIT_LESSONS, ...extra };
}

/** Units of the final-project course, in design order: 15 core units and 4 extension units. */
const FINAL_PROJECT_UNITS: Module[] = [
  unit("0", "opening", "פתיחה: הפרויקט שלך", "הצעת פרויקט, נתוני פתיחה, רשימת תוצרים ולוח זמנים עד ההגשה.", {
    preview: true,
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הצעת הפרויקט ולוח הזמנים" },
      { slug: "hard-case", title: "המקרה הקשה: פרויקט גדול מדי ונתונים חסרים" },
      { slug: "own-project", title: "הפרויקט שלך: ההצעה ולוח הזמנים" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("1", "loads", "טבלת עומסים ומקדמי ביקוש", "טבלת עומסים אחת לכל המתקן.", {
    preview: true,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: טבלת העומסים של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: שלושה מדחסים זהים שאינם שורה אחת" },
      { slug: "own-project", title: "הפרויקט שלך: טבלת העומסים" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("2", "lighting", "תכנון תאורה ותאורת חירום", "חישוב תאורה ופריסת גופים לכל חלל.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: התאורה של אולם הייצור" },
      { slug: "hard-case", title: "המקרה הקשה: חצי מהגופים, ותאורת חירום" },
      { slug: "own-project", title: "הפרויקט שלך: תאורה ותאורת חירום" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("3", "motors", "מנועים ומתנעים", "שיטת התנעה וזרם התנעה לכל מנוע.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: טבלת המנועים של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: ההתנעה של המטחנה" },
      { slug: "own-project", title: "הפרויקט שלך: טבלת המנועים" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("4", "transformer", "גודל החיבור, בחירת השנאי והערכת גורם ההספק", "הספק השנאי, מתח הקצר שלו והערכה ראשונית של הקבלים.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: השנאי של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: שני סטודנטים, שני שנאים" },
      { slug: "own-project", title: "הפרויקט שלך: השנאי" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("5", "single-line", "חד־קווי עקרוני, חלוקת לוחות ושיטת הארקה", "חד־קווי עקרוני, עם פסי צבירה חיוניים ולא חיוניים.", {
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: התרשים החד־קווי של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: מה מוזן מהפסים החיוניים", public: false },
      { slug: "own-project", title: "הפרויקט שלך: חלוקת הלוחות", public: false },
      { slug: "review", title: "ביקורת לפני הגשה", public: false },
    ],
  }),
  unit("6", "short-circuit", "זרמי קצר: השיטה והלוח הראשי", "עכבת השנאי, תרומת המנועים וזרם הקצר בלוח הראשי.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הקצר שמגיע מהשנאי" },
      { slug: "product-peak", title: "התוצר והדוגמה: המנועים, הסכום וזרם השיא" },
      { slug: "hard-case", title: "המקרה הקשה: חישוב מהיר מול חישוב מלא" },
      { slug: "own-project", title: "הפרויקט שלך: זרם הקצר" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("7", "circuit-card", "כרטיס מעגל: הגנה, כבל וארבע בדיקות", "טבלת כבלים והגנות לכל מעגל במתקן, עם ארבע בדיקות לכל שורה.", {
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: כרטיס מעגל, מהזרם ועד החתך", public: false },
      { slug: "product-faults", title: "התוצר והדוגמה: אותו כבל, בקצר ובתקלה", public: false },
      { slug: "hard-case-loading", title: "המקרה הקשה: העמסה בתעלה חשופה לשמש על הגג", public: false },
      { slug: "voltage-drop-rule", title: "מפל מתח: מה קובעת התקנה, ומה מחליט המתכנן" },
      { slug: "hard-case-voltage-drop", title: "המקרה הקשה: הזנה של 180 מטר" },
      { slug: "hard-case-short-circuit", title: "המקרה הקשה: קצר ליד הלוח ועמידה תרמית", public: false },
      { slug: "hard-case-fault-loop", title: "המקרה הקשה: לולאת תקלה וזמן ניתוק", public: false },
      { slug: "own-project", title: "הפרויקט שלך: שאר המעגלים", public: false },
      { slug: "review", title: "ביקורת לפני הגשה", public: false },
    ],
  }),
  unit("8", "switchgear", "ציוד מיתוג, כושר ניתוק ופסי צבירה", "כושר ניתוק לכל מפסק, טבלת לוח ופסי צבירה.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הלוח הראשי של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: המרחק בין המבודדים" },
      { slug: "own-project", title: "הפרויקט שלך: הלוח הראשי" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("9", "earthing", "הגנה מפני חשמול והארקות", "שיטת ההגנה, הארקת יסוד, מפסקי מגן, והגנה מפני ברקים ומתחי יתר.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הגנה מפני חשמול במפעל" },
      { slug: "hard-case", title: "המקרה הקשה: תקלה בבית המשאבות" },
      { slug: "hard-case-surge", title: "המקרה הקשה: מגן מתח יתר ובקר רחוק" },
      { slug: "own-project", title: "הפרויקט שלך: הארקות ומתחי יתר" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("10", "selectivity", "סלקטיביות", "טבלת סלקטיביות לפי נתוני יצרן.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: תקלה אחת, ארבעה מבטחים" },
      { slug: "hard-case", title: "המקרה הקשה: הנתיך במתח הגבוה מול המפסק הראשי" },
      { slug: "own-project", title: "הפרויקט שלך: טבלת הסלקטיביות" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("11", "power-factor", "שיפור גורם הספק: תכנון מפורט", "סוללת קבלים, דרגות, נגדי פריקה והגנות.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: סוללת הקבלים של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: לילה שקט והרמוניות" },
      { slug: "own-project", title: "הפרויקט שלך: סוללת הקבלים" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("12", "substation", "תחנת הטרנספורמציה", "חדר התחנה, ציוד המתח הגבוה, הארקת התחנה והתיאום עם חברת החשמל.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: חדר השנאי של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: 35 מעלות בחוץ" },
      { slug: "own-project", title: "הפרויקט שלך: חדר השנאי והתיאום" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("13", "control", "בקרה", "טבלת כניסות ויציאות ותוכנית סולם.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הבקרה של בית המשאבות" },
      { slug: "hard-case", title: "המקרה הקשה: מלחץ למספר בבקר" },
      { slug: "own-project", title: "הפרויקט שלך: הבקרה" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("14", "finish", "סיום: ביקורת עקביות, שרטוטים והכנה להגנה", "ספר מוכן להגשה: חד־קווי, מבטי לוחות, תוכניות מאור וכוח וכתב כמויות.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: מה יש בספר מוכן" },
      { slug: "hard-case", title: "המקרה הקשה: מנוע אחד השתנה" },
      { slug: "own-project", title: "הפרויקט שלך: בדיקת עקביות וסגירה" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("א", "ext-generator", "הרחבה: גיבוי בגנרטור", "העומסים החיוניים, הספק הגנרטור לפי התנעת מנועים, מחלף וזרם הקצר הנמוך של גנרטור.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: הגנרטור של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: קצר בעבודת גנרטור" },
      { slug: "own-project", title: "הפרויקט שלך: הגנרטור" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("ב", "ext-hv-switchgear", "הרחבה: מסדר מתח גבוה", "תאי המסדר, מנתק־נתיכים מול מפסק עם ממסרי הגנה, חיגורים ותיאום ההגנות.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: תאי המסדר והממסרים" },
      { slug: "hard-case", title: "המקרה הקשה: הכיול המיידי של הממסר" },
      { slug: "own-project", title: "הפרויקט שלך: המסדר" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("ג", "ext-parallel-transformers", "הרחבה: שנאים במקביל", "תנאי החיבור, חלוקת העומס, מצמד פסים, וזרם קצר שכמעט מוכפל.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: שני שנאים, עומס אחד" },
      { slug: "hard-case", title: "המקרה הקשה: הלוח שנבנה לשנאי אחד" },
      { slug: "own-project", title: "הפרויקט שלך: השנאים במקביל" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
  unit("ד", "ext-ups-dc", "הרחבה: אל־פסק וזרם ישר", "זמן גיבוי, קיבולת מצברים, מפסקים לזרם ישר ו־110 וולט לפיקוד המסדר.", {
    public: false,
    lessons: [
      { slug: "product", title: "התוצר והדוגמה: האל־פסק של המפעל" },
      { slug: "hard-case", title: "המקרה הקשה: 110 וולט על הנייר" },
      { slug: "own-project", title: "הפרויקט שלך: הגיבוי" },
      { slug: "review", title: "ביקורת לפני הגשה" },
    ],
  }),
];

export const FINAL_PROJECT_TRACK = "final-project";

export const TRACKS: Track[] = [
  {
    slug: "basics",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "יסודות החשמל",
    audience: "בלי צורך ברקע קודם",
    description: "מתח, זרם, התנגדות והספק. 20 פרקים קצרים, בלי ידע קודם, על דירה אחת שמלווה את כל הקורס.",
    icon: "⚡",
    image: "/images/tracks/basics.webp",
    tier: "free",
    modules: BASICS_MODULES,
  },
  {
    slug: "bagrut",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "בגרות בחשמל",
    audience: "תלמידי מגמת חשמל",
    description: "הכנה לשאלון מערכות חשמל (845381): זרם ישר, זרם חילופין, תלת־מופעי ומערכות ספרתיות.",
    icon: "🎓",
    image: "/images/tracks/bagrut.webp",
    tier: "free",
    modules: BAGRUT_MODULES,
  },
  {
    slug: "technician",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "טכנאי והנדסאי חשמל",
    audience: "סטודנטים במכללות (מה\"ט)",
    description: "תורת החשמל, מכונות, מתקנים, מערכות הספק, פיקוד ובקרה, לפי תוכנית הלימודים של מה\"ט.",
    icon: "🛠️",
    image: "/images/tracks/technician.webp",
    tier: "pro",
    modules: TECHNICIAN_MODULES,
  },
  {
    slug: FINAL_PROJECT_TRACK,
    created: "2026-12-22T07:08:49+02:00",
    public: true,
    title: "פרויקט גמר להנדסאי חשמל",
    audience: "סטודנטים להנדסאי חשמל שעובדים על פרויקט הגמר",
    description: "מתכננים מפעל שלם שלב אחרי שלב, ובכל יחידה ממלאים פרק אחד בספר הפרויקט שלך. הקורס בבנייה: יחידה 1 מלאה, ויש שיעורים ראשונים ביחידות 5 ו-7.",
    icon: "🏭",
    image: "/images/tracks/final-project.webp",
    tier: "pro",
    feature: "final_project",
    modules: FINAL_PROJECT_UNITS,
  },
  {
    slug: "academic",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "הנדסת חשמל (תואר)",
    audience: "סטודנטים לתואר ראשון",
    description: "ניתוח מערכות הספק, יציבות, זרמי קצר ובקרה, ברמה האקדמית.",
    icon: "📐",
    image: "/images/tracks/academic.webp",
    tier: "pro",
    modules: ACADEMIC_MODULES,
  },
  {
    slug: "licensing",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "בחינות רישוי חשמלאים",
    audience: "חשמלאי מעשי, מוסמך, הנדסאי ומהנדס",
    description: "תקנות החשמל, הגנות, הארקות ומתקנים, לקראת בחינות הרישוי.",
    icon: "📜",
    image: "/images/tracks/licensing.webp",
    tier: "free",
    modules: LICENSING_MODULES,
  },
  {
    slug: "shock-protection",
    created: "2026-12-25T09:28:31+02:00",
    title: "הארקות ואמצעי הגנה בפני חשמול",
    audience: "חשמלאים מוסמכים, הנדסאים, מהנדסים, מתכננים ובודקים",
    description: "למה כל שיטת הגנה עובדת, מה היא דורשת, ואיך היא נכשלת גם כשהמתקן עומד בתקנות. מהפיזיקה ועד איתור ליקויים בשטח.",
    icon: "⏚",
    image: "/images/tracks/shock-protection.webp",
    tier: "pro",
    modules: SHOCK_PROTECTION_MODULES,
  },
  {
    slug: "professionals",
    created: "2026-11-01T19:57:09+02:00",
    public: true,
    title: "אנשי מקצוע",
    audience: "חשמלאים בשטח, מתכננים ומהנדסים",
    description: "חישובים, תקנות, חידושים ונישות: מתח גבוה, גנרטורים, אנרגיה מתחדשת ועוד.",
    icon: "🏗️",
    image: "/images/tracks/professionals.webp",
    tier: "pro",
    modules: PROFESSIONALS_MODULES,
  },
  {
    slug: "building-maintenance",
    created: "2026-12-24T09:56:42+02:00",
    title: "ניהול אחזקת מבנים",
    audience: "מנהלי אחזקה ואחראי מבנים",
    description: "ממדיניות ותקציב ועד בדיקות חובה וקבלנים: 20 פרקים על בניין אחד, עם תרגולים, מבחנים, כרטיסיות ומבחן גמר.",
    icon: "🏢",
    image: "/images/tracks/building-maintenance.webp",
    tier: "pro",
    course: "building-maintenance",
    modules: courseModules("building-maintenance"),
  },
  {
    slug: "high-voltage",
    created: "2026-12-24T22:24:12+02:00",
    title: "מערכות מתח גבוה: תפעול, מיתוג ובטיחות",
    audience: "חשמלאים וצוותי אחזקה",
    description: "מסדרים, שנאים, כבלים והגנות במפעל אחד, ומיתוג בטוח בהדמיה לפני שניגשים למסדר אמיתי. 18 פרקים ומבחן גמר.",
    icon: "🔌",
    image: "/images/tracks/high-voltage.webp",
    tier: "pro",
    course: "high-voltage",
    modules: courseModules("high-voltage"),
  },
  ...SPECIALIST_TRACKS,
];

export function getTrack(slug: string): Track | undefined {
  return TRACKS.find((t) => t.slug === slug);
}

export function getModule(trackSlug: string, moduleSlug: string): { track: Track; module: Module } | undefined {
  const track = getTrack(trackSlug);
  const module = track?.modules.find((m) => m.slug === moduleSlug);
  return track && module ? { track, module } : undefined;
}

/** Is the lesson open to visitors? Its track must be public, and neither the module nor the lesson held back. */
export function isLessonPublic(track: Track, module: Module, lesson: LessonRef): boolean {
  return isPublic(track) && module.public !== false && lesson.public !== false;
}

/** The feature a user needs for the lessons of a module: by the track's own feature or tier, with open preview modules. */
export function requiredFeature(track: Track, module?: Module): LessonFeature {
  if (track.feature === "final_project") return module?.preview ? "final_project.preview" : "final_project";
  return track.tier === "pro" ? "lessons.advanced" : "lessons.basic";
}

export function lessonPath(track: string, module: string, lesson: string): string {
  return `${track}/${module}/${lesson}`;
}

export function allLessonPaths(): string[] {
  return TRACKS.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => lessonPath(t.slug, m.slug, l.slug))));
}
