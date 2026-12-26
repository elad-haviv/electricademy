import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

/* ───────────── Users & Auth.js ───────────── */

export const roleEnum = pgEnum("role", ["member", "author", "moderator", "admin"]);

export const users = pgTable("user", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  role: roleEnum("role").notNull().default("member"),
  /** Self-declared learning level / persona, e.g. "bagrut", "licensing". */
  level: text("level"),
  bio: text("bio"),
  xp: integer("xp").notNull().default(0),
  /** The picture of the public profile: an id in profile_picture. The picture of the Google account (`image`) is never shown. */
  picture: text("picture"),
  /** The name shown in the community, on the public profile and on articles, chosen by the member. null = not chosen yet, and no profile (lib/community/names.ts). */
  displayName: text("display_name"),
  /** Until then the member may read and not write in the community; set by a manager. */
  suspendedUntil: timestamp("suspended_until", { mode: "date" }),
  /** Kinds of news (lib/news.ts, NEWS_KINDS) that this person turned off. */
  mutedNews: jsonb("muted_news").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
}, (t) => [uniqueIndex("user_display_name_idx").on(sql`lower(${t.displayName})`)]);

/** Pictures that members put on their public profile, one for each. A new picture gets a new id, so its address changes. */
export const profilePictures = pgTable("profile_picture", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  mime: text("mime").notNull(),
  bytes: bytea("bytes").notNull(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/* ───────────── Learning ───────────── */

/**
 * XP for what is not a lesson or a simulator module: one row for each time it was given, so that it is never given twice
 * and can be taken back. Written only by apps/web/src/lib/xpStore.ts, which keeps `user.xp` in step.
 */
export const xpAwards = pgTable(
  "xp_award",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** One of XP_KINDS (apps/web/src/lib/xp.ts). */
    kind: text("kind").notNull(),
    /** What it was given for, e.g. "license-exam:technician" or "thread:12". */
    ref: text("ref").notNull(),
    amount: integer("amount").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind, t.ref] }), index("xp_award_ref_idx").on(t.kind, t.ref)],
);

/** Tracks, modules and lessons live in /content as MDX; progress references them by path. */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** "<track>/<module>/<lesson>" */
    lessonPath: text("lesson_path").notNull(),
    completedAt: timestamp("completed_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonPath] })],
);

/**
 * A learner's progress in a self-contained course app (the courses under /courses, e.g. "building-maintenance"):
 * segments read, quiz and exam scores, practices done, flashcard boxes. One row per user and course.
 * The shape of `state` is owned by the web app (apps/web/src/lib/courses/progress.ts): it is validated
 * there on every write, and two devices are merged there rather than one overwriting the other.
 */
export const courseProgress = pgTable(
  "course_progress",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Course slug, e.g. "building-maintenance". */
    course: text("course").notNull(),
    state: jsonb("state").$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.course] })],
);

export const questionSourceEnum = pgEnum("question_source", ["original", "bagrut", "mahat", "licensing", "academic"]);

export const questions = pgTable(
  "question",
  {
    id: serial("id").primaryKey(),
    topic: text("topic").notNull(),
    level: text("level").notNull(),
    source: questionSourceEnum("source").notNull().default("original"),
    difficulty: integer("difficulty").notNull().default(1),
    prompt: text("prompt").notNull(),
    choices: jsonb("choices").$type<string[]>().notNull(),
    answerIndex: integer("answer_index").notNull(),
    explanation: text("explanation"),
    isPro: boolean("is_pro").notNull().default(false),
  },
  (t) => [index("question_topic_idx").on(t.topic)],
);

export const quizAttempts = pgTable("quiz_attempt", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  quizKey: text("quiz_key").notNull(),
  score: integer("score").notNull(),
  total: integer("total").notNull(),
  answers: jsonb("answers").$type<Record<string, number>>().notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

/* ───────────── Community (docs/ARCHITECTURE.md, "Community") ───────────── */

export const threads = pgTable(
  "thread",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    /** The words of `doc`, without its quotes: for search, excerpts and checking quotes. */
    body: text("body").notNull(),
    /** The text with its formatting; the shape is owned by the web app (lib/community/doc.ts). null = plain text from before. */
    doc: jsonb("doc").$type<unknown>(),
    tag: text("tag").notNull(),
    authorId: text("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Optional link to the lesson the discussion is about. */
    lessonPath: text("lesson_path"),
    acceptedPostId: integer("accepted_post_id"),
    /** The answer was marked by a manager and not by the asker. */
    acceptedByManager: boolean("accepted_by_manager").notNull().default(false),
    /** Hidden by a manager: only managers and the author see it. */
    hiddenAt: timestamp("hidden_at", { mode: "date" }),
    pinnedAt: timestamp("pinned_at", { mode: "date" }),
    /** Closed to new replies by a manager. */
    lockedAt: timestamp("locked_at", { mode: "date" }),
    /** The opening text was deleted by its author; the replies stay. */
    deletedAt: timestamp("deleted_at", { mode: "date" }),
    /** Edited by its author. A manager's edit is in community_log. */
    editedAt: timestamp("edited_at", { mode: "date" }),
    /** The last new message; what the list is sorted by. */
    lastActivityAt: timestamp("last_activity_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("thread_tag_idx").on(t.tag), index("thread_created_idx").on(t.createdAt), index("thread_activity_idx").on(t.lastActivityAt), index("thread_lesson_idx").on(t.lessonPath)],
);

export const posts = pgTable(
  "post",
  {
    id: serial("id").primaryKey(),
    threadId: integer("thread_id").notNull().references(() => threads.id, { onDelete: "cascade" }),
    authorId: text("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    doc: jsonb("doc").$type<unknown>(),
    /** Hidden by a manager: only managers and the author see it. */
    hiddenAt: timestamp("hidden_at", { mode: "date" }),
    deletedAt: timestamp("deleted_at", { mode: "date" }),
    editedAt: timestamp("edited_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("post_thread_idx").on(t.threadId), index("post_author_idx").on(t.authorId)],
);

/** What a member has read of a discussion, and whether they follow it. */
export const threadMembers = pgTable(
  "thread_member",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    threadId: integer("thread_id").notNull().references(() => threads.id, { onDelete: "cascade" }),
    /** 0 = only the opening message. */
    lastReadPostId: integer("last_read_post_id").notNull().default(0),
    following: boolean("following").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.threadId] }), index("thread_member_thread_idx").on(t.threadId)],
);

/**
 * Everything a manager did in the community, and every earlier version of an edited message. The public notices
 * ("edited by a manager, because...") are read from here, so an action cannot be done without its notice.
 * Rows are only added; undoing an action adds a row and sets `undoneAt` on the first one.
 */
export const communityLog = pgTable(
  "community_log",
  {
    id: serial("id").primaryKey(),
    threadId: integer("thread_id").references(() => threads.id, { onDelete: "cascade" }),
    /** null = the thread itself (its title, topic or opening message). */
    postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
    /** Kinds: lib/community/labels.ts, LOG_KINDS. */
    kind: text("kind").notNull(),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    /** Whose message or account it was. */
    subjectId: text("subject_id").references(() => users.id, { onDelete: "cascade" }),
    /** One of REASONS; its wording is public. */
    reason: text("reason"),
    /** An explanation for the author only. */
    note: text("note"),
    /** Before and after, for the author and the managers only: a removed text may be private or dangerous. */
    before: jsonb("before").$type<unknown>(),
    after: jsonb("after").$type<unknown>(),
    undoneAt: timestamp("undone_at", { mode: "date" }),
    appeal: text("appeal"),
    appealedAt: timestamp("appealed_at", { mode: "date" }),
    appealAccepted: boolean("appeal_accepted"),
    appealAnswer: text("appeal_answer"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("community_log_thread_idx").on(t.threadId), index("community_log_created_idx").on(t.createdAt), index("community_log_subject_idx").on(t.subjectId)],
);

/** Mistakes and problems that members report in the site's content (docs/ARCHITECTURE.md, "Reports of mistakes"). */
export const contentFeedback = pgTable(
  "content_feedback",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** What it is about: "article:<slug>", "lesson:<path>", "exam:<n>"... (lib/feedback/subject.ts). */
    about: text("about").notNull(),
    /** The name and address of the page when it was reported, so that the report is clear also after the page has changed. */
    title: text("title").notNull(),
    href: text("href").notNull(),
    /** Where in the page: the nearest heading, or the screen of a course. */
    place: text("place"),
    /** The words that the reporter marked. */
    excerpt: text("excerpt"),
    /** One of FEEDBACK_KINDS (lib/feedback/labels.ts). null = not chosen. */
    kind: text("kind"),
    note: text("note").notNull(),
    /** "open" | "accepted" | "rejected" */
    status: text("status").notNull().default("open"),
    /** One of REJECT_REASONS, when rejected. */
    reason: text("reason"),
    /** A manager's words to the reporter. */
    answer: text("answer"),
    decidedBy: text("decided_by").references(() => users.id, { onDelete: "set null" }),
    decidedAt: timestamp("decided_at", { mode: "date" }),
    /** The content was corrected, after the report was accepted. */
    fixedAt: timestamp("fixed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("content_feedback_status_idx").on(t.status, t.fixedAt), index("content_feedback_user_idx").on(t.userId, t.createdAt)],
);

/** Notifications inside the site. */
export const notifications = pgTable(
  "notification",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Kinds: lib/community/labels.ts, NOTICE_KINDS. */
    kind: text("kind").notNull(),
    threadId: integer("thread_id").references(() => threads.id, { onDelete: "cascade" }),
    postId: integer("post_id").references(() => posts.id, { onDelete: "cascade" }),
    logId: integer("log_id").references(() => communityLog.id, { onDelete: "cascade" }),
    /** The report of a mistake in the content that was decided on. */
    feedbackId: integer("feedback_id").references(() => contentFeedback.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    /** For news of the content (lib/news.ts): the track or course that has new lessons, e.g. "track:basics". */
    subject: text("subject"),
    /** What is new, as keys of the content: "article:<slug>", "track:<slug>", "course:<slug>", "lesson:<path>". */
    items: jsonb("items").$type<string[]>(),
    /** How many new messages one unread notification stands for. */
    count: integer("count").notNull().default(1),
    readAt: timestamp("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.readAt)],
);

/** The content that visitors can see, since when, and when its users were told. What was told once is not told again. */
export const publishedContent = pgTable("published_content", {
  /** As in notification.items. */
  key: text("key").primaryKey(),
  since: timestamp("since", { mode: "date" }).notNull().defaultNow(),
  /** null = public only a short while, and may still be taken back. */
  toldAt: timestamp("told_at", { mode: "date" }),
});

/** Discussion under a licensing-exam bank question (/license-exam/q/<n>). */
export const examComments = pgTable(
  "exam_comment",
  {
    id: serial("id").primaryKey(),
    /** Question number in the bank ("שאלה N"). */
    questionN: integer("question_n").notNull(),
    /** The question's serial when the comment was written; a renumbered bank hides stale threads. */
    questionSerial: text("question_serial"),
    authorId: text("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** One level of replies. */
    parentId: integer("parent_id"),
    body: text("body").notNull(),
    /** Optional "I think the answer is N" (1-4), tallied as the community's answer. */
    suggestedAnswer: integer("suggested_answer"),
    /** Marked as the answer that helped, by whoever opened this part of the discussion or by a manager. */
    helpedAt: timestamp("helped_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { mode: "date" }),
  },
  (t) => [index("exam_comment_question_idx").on(t.questionN)],
);

export const voteTargetEnum = pgEnum("vote_target", ["thread", "post"]);

export const votes = pgTable(
  "vote",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    targetType: voteTargetEnum("target_type").notNull(),
    targetId: integer("target_id").notNull(),
    value: integer("value").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.targetType, t.targetId] })],
);

export const reports = pgTable("report", {
  id: serial("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetType: voteTargetEnum("target_type").notNull(),
  targetId: integer("target_id").notNull(),
  /** One of REPORT_REASONS (lib/community/labels.ts). */
  reason: text("reason").notNull(),
  detail: text("detail"),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
}, (t) => [uniqueIndex("report_open_idx").on(t.reporterId, t.targetType, t.targetId).where(sql`not ${t.resolved}`)]);

/* ───────────── Commerce ───────────── */

export const planEnum = pgEnum("plan", ["free", "pro"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["active", "trialing", "past_due", "canceled"]);

export const subscriptions = pgTable("subscription", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  plan: planEnum("plan").notNull(),
  status: subscriptionStatusEnum("status").notNull(),
  provider: text("provider").notNull(),
  providerRef: text("provider_ref"),
  currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

/** Grants for separately sold products (e.g. "license_exam", "blue_grid"). */
export const entitlements = pgTable(
  "entitlement",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    feature: text("feature").notNull(),
    source: text("source").notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.feature] })],
);

export const productStatusEnum = pgEnum("product_status", ["live", "beta", "coming_soon"]);

export const products = pgTable("product", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull(),
  description: text("description").notNull(),
  url: text("url"),
  status: productStatusEnum("status").notNull().default("live"),
  featured: boolean("featured").notNull().default(false),
  /** Content topics where a contextual banner for this product should appear. */
  topics: text("topics").array().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const waitlist = pgTable(
  "waitlist",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    productSlug: text("product_slug").notNull().references(() => products.slug, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("waitlist_email_product_idx").on(t.email, t.productSlug)],
);

/* ───────────── Simulators ───────────── */

export const tierEnum = pgEnum("tier", ["free", "pro"]);

/** Registry of simulators. Existing ones are standalone apps in their own repos. */
export const simulators = pgTable("simulator", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  url: text("url").notNull(),
  repo: text("repo"),
  level: text("level").notNull(),
  topics: text("topics").array().notNull().default([]),
  tier: tierEnum("tier").notNull().default("free"),
  embeddable: boolean("embeddable").notNull().default(false),
  /** Shown to everyone only when true; otherwise only the site's admins see it (lib/visibility.ts). Set in seed.ts. */
  public: boolean("public").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Progress reported by simulators through @electricademy/sim-sdk. */
export const simSessions = pgTable(
  "sim_session",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    simulatorSlug: text("simulator_slug").notNull().references(() => simulators.slug, { onDelete: "cascade" }),
    /** "opened" | "ready" | "progress" | "completed" */
    event: text("event").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("sim_session_user_sim_idx").on(t.userId, t.simulatorSlug)],
);

/* ───────────── License-exam content protection (docs/ARCHITECTURE.md, "Content protection") ───────────── */

/**
 * Which bank questions each user and each IP saw ("view") or opened the answer of ("answer"), one row per
 * distinct question per day. The daily budgets count these rows, so seeing a question again is free.
 * Rows older than a week are pruned.
 */
export const examContentAccess = pgTable(
  "exam_content_access",
  {
    /** "u:<user id>" or "ip:<address or IPv6 /64>". */
    subject: text("subject").notNull(),
    /** YYYY-MM-DD, Israel time. */
    day: text("day").notNull(),
    /** "view" | "answer" */
    kind: text("kind").notNull(),
    questionN: integer("question_n").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.subject, t.day, t.kind, t.questionN] }), index("exam_content_access_day_idx").on(t.day)],
);

/** Fixed-window request counters ("u:<id>" / "ip:<addr>" per minute). Pruned after a day. */
export const rateLimitCounters = pgTable(
  "rate_limit_counter",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { mode: "date" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] }), index("rate_limit_counter_window_idx").on(t.windowStart)],
);

/** Requests refused by the content limits, for the owner to review (at most one row per subject and reason per 10 minutes). */
export const contentAbuseEvents = pgTable(
  "content_abuse_event",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id"),
    ip: text("ip"),
    /** e.g. "user-per-minute", "user-views-per-day", "ip-answers-per-day", "bad-exam-ticket". */
    reason: text("reason").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("content_abuse_event_created_idx").on(t.createdAt), index("content_abuse_event_user_idx").on(t.userId)],
);

/* ───────────── Project files (the final-project course) ───────────── */

/**
 * A learner's project file (תיק הפרויקט): the data they enter and the results they save while working
 * through a course that builds one document across its units. One file per user and course.
 * The shape of `data` is owned by the web app (apps/web/src/lib/projectFile.ts) and validated there.
 */
export const projectFiles = pgTable(
  "project_file",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Track slug of the course, e.g. "final-project". */
    course: text("course").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    /** Bumped on every save; a save from an outdated copy (phone vs. computer) is refused. */
    revision: integer("revision").notNull().default(1),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.course] })],
);

/* ───────────── Categories of tracks and articles ───────────── */

/**
 * How the site's owner divided the tracks or the articles into categories, edited at /admin/categories.
 * One row per kind; no row = the default division. The shape of `data` is owned by the web app
 * (apps/web/src/lib/categories.ts) and validated there.
 */
export const categoryLayouts = pgTable("category_layout", {
  /** "tracks" | "articles" | "levels" (the levels of difficulty of the tracks) */
  kind: text("kind").primaryKey(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  /** Bumped on every save; a save from an outdated copy (phone vs. computer) is refused. */
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

/* ───────────── Editing from inside the site (docs/ARCHITECTURE.md, "Editing from the site") ───────────── */

/**
 * What the owner changed from inside the site, over what the repository says. One row per field, e.g.
 * "lesson:basics/circuits/ohms-law#title". The keys and the shape of the values are owned by the web app
 * (apps/web/src/lib/edits). The repository is never written to: deleting a row brings its version back.
 */
export const contentEdits = pgTable("content_edit", {
  key: text("key").primaryKey(),
  /** What visitors get. null = nothing is published for this field, only a draft. */
  value: jsonb("value").$type<unknown>(),
  /** The repository's version when `value` was saved. A repository that has moved on since then is a conflict. */
  base: jsonb("base").$type<unknown>(),
  /** Saved, and not on the site yet. Only the owner sees it. */
  draft: jsonb("draft").$type<unknown>(),
  draftBase: jsonb("draft_base").$type<unknown>(),
  /** Bumped on every save; a save from an outdated copy (phone vs. computer) is refused. */
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

/** Every change made from the site, for the history page and for undo. Rows are only added. */
export const contentRevisions = pgTable(
  "content_revision",
  {
    id: serial("id").primaryKey(),
    key: text("key").notNull(),
    /** "publish" | "draft" | "discard" | "reset" */
    action: text("action").notNull(),
    /** The published value before and after; for a draft, the draft. null = the repository's version. */
    before: jsonb("before").$type<unknown>(),
    after: jsonb("after").$type<unknown>(),
    /** The repository's version that went with `before`, so that undo meets later changes there like any edit. */
    beforeBase: jsonb("before_base").$type<unknown>(),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("content_revision_key_idx").on(t.key), index("content_revision_created_idx").on(t.createdAt)],
);

export const contentRequestStatusEnum = pgEnum("content_request_status", ["open", "in_progress", "waiting", "closed"]);

/** Notes the owner leaves for Claude on a page or on a locked block. Read with `pnpm content:pull`. */
export const contentRequests = pgTable("content_request", {
  id: serial("id").primaryKey(),
  /** Address of the page the note was written on. */
  path: text("path").notNull(),
  /** The text the note is about, when it is about one block. */
  excerpt: text("excerpt"),
  note: text("note").notNull(),
  status: contentRequestStatusEnum("status").notNull().default("open"),
  /** What was done, or the address of the pull request. */
  answer: text("answer"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

/** The media library. The files are in the database, so one backup holds the texts and their pictures. */
export const mediaFiles = pgTable(
  "media_file",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    /** Default description for new insertions; for a picture, its alt text. */
    alt: text("alt").notNull().default(""),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    width: integer("width"),
    height: integer("height"),
    bytes: bytea("bytes").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("media_file_created_idx").on(t.createdAt)],
);
