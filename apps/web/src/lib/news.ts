/**
 * News of the site's content: a new course or track, a new article, new lessons in a course that the learner has
 * started. The rules, without the database (./newsStore). Browser-safe.
 */
export const NEWS_KINDS = ["new-course", "course-update", "new-article"] as const;
export type NewsKind = (typeof NEWS_KINDS)[number];

export const NEWS_LABELS: Record<NewsKind, string> = {
  "new-course": "קורס או מסלול חדש באתר",
  "course-update": "שיעורים חדשים בקורס שהתחלתי",
  "new-article": "מאמר חדש",
};

/** Something that visitors can open now. */
export interface Published {
  title: string;
  href: string;
  summary?: string;
  /** A lesson: the key of its track. */
  of?: string;
  /** A track made of a course and that course: the key of the other one, which shows the same content. */
  twin?: string;
}
/** By key: "article:<slug>", "track:<slug>", "course:<slug>", "lesson:<path>". */
export type News = ReadonlyMap<string, Published>;

/** What was published by mistake can be taken back in this time, and nobody is told. */
export const GRACE_MS = 10 * 60_000;

export interface Seen {
  key: string;
  since: Date;
  toldAt: Date | null;
}
export interface Plan {
  /** Public now and not known yet. */
  add: string[];
  /** Not public any more, and nobody was told: forgotten. */
  forget: string[];
  /** Done with: told now, or part of something that was. */
  told: string[];
  courses: string[];
  articles: string[];
  /** New lessons, by the key of their track. */
  lessons: Map<string, string[]>;
}

/** What to tell, from what is public now and what was already known. `seen` is empty only on the first run ever, which tells nothing. */
export function planNews(now: News, seen: readonly Seen[], at: Date): Plan {
  const known = new Map(seen.map((s) => [s.key, s]));
  const plan: Plan = { add: [...now.keys()].filter((k) => !known.has(k)), forget: seen.filter((s) => !s.toldAt && !now.has(s.key)).map((s) => s.key), told: [], courses: [], articles: [], lessons: new Map() };
  const wasTold = (key: string | undefined) => key !== undefined && known.get(key)?.toldAt != null;
  const due = [...now].filter(([k]) => {
    const s = known.get(k);
    return s && !s.toldAt && at.getTime() - s.since.getTime() >= GRACE_MS;
  });
  const isDue = new Set(due.map(([k]) => k));
  const fresh = new Set<string>();
  for (const [key, p] of due) {
    if (key.startsWith("article:")) plan.articles.push(key);
    else if (p.of === undefined) {
      if (key.startsWith("track:")) fresh.add(key);
      // the same content under its other address is not news, and of the two the track is the one told
      if (!wasTold(p.twin) && !(key.startsWith("course:") && p.twin && isDue.has(p.twin))) plan.courses.push(key);
    } else continue;
    plan.told.push(key);
  }
  for (const [key, p] of now) {
    if (p.of === undefined || wasTold(key)) continue;
    // the lessons that a new track opens with are the track, also those added a moment ago
    if (fresh.has(p.of)) plan.told.push(key);
    else if (isDue.has(key) && wasTold(p.of)) {
      plan.lessons.set(p.of, [...(plan.lessons.get(p.of) ?? []), key]);
      plan.told.push(key);
    }
  }
  return plan;
}

export interface NewsWords {
  /** Before the name, e.g. "מאמר חדש:". */
  lead: string;
  name: string | null;
}

const NAMES = 3;
const names = (all: Published[]) => all.slice(0, NAMES).map((p) => p.title).join(" · ") + (all.length > NAMES ? ` ועוד ${all.length - NAMES}` : "");

/** What a notification says and where it leads. null = nothing of it is public any more. */
export function newsNotice(kind: NewsKind, subject: string | null, items: readonly string[], now: News): { words: NewsWords; href: string; excerpt: string | null } | null {
  const all = [...new Set(items)].flatMap((k) => now.get(k) ?? []);
  const [one] = all;
  if (!one) return null;
  if (kind === "course-update") {
    const course = subject ? now.get(subject) : undefined;
    if (!course) return null;
    return { words: { lead: all.length === 1 ? "שיעור חדש במסלול" : `${all.length} שיעורים חדשים במסלול`, name: course.title }, href: all.length === 1 ? one.href : course.href, excerpt: names(all) };
  }
  if (all.length === 1) {
    const lead = kind === "new-article" ? "מאמר חדש:" : one.href.startsWith("/courses/") ? "קורס חדש:" : "מסלול חדש:";
    return { words: { lead, name: one.title }, href: one.href, excerpt: one.summary ?? null };
  }
  return { words: { lead: kind === "new-article" ? `${all.length} מאמרים חדשים` : `${all.length} קורסים ומסלולים חדשים`, name: null }, href: kind === "new-article" ? "/articles" : "/tracks", excerpt: names(all) };
}
