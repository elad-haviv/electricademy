import { z } from "zod";
import { SITE_TEXTS } from "../siteTexts";

/**
 * What the owner can change from inside the site, and the key each change is stored under:
 * "<kind>:<id>#<field>", e.g. "lesson:basics/circuits/ohms-law#title". Browser-safe.
 * See docs/ARCHITECTURE.md, "Editing from the site".
 */
export const EDIT_KINDS = ["track", "module", "lesson", "article", "course", "sim", "site"] as const;
export type EditKind = (typeof EDIT_KINDS)[number];

export const FIELDS = {
  track: ["title", "description", "audience", "image", "public", "order"],
  module: ["title", "description", "public", "order"],
  lesson: ["title", "summary", "public", "body"],
  article: ["title", "summary", "author", "image", "public", "body", "created"],
  course: ["title", "description", "public"],
  sim: ["title", "description", "public"],
  site: ["text"],
} as const satisfies Record<EditKind, readonly string[]>;
export type EditField = "title" | "description" | "summary" | "audience" | "author" | "image" | "public" | "order" | "body" | "created" | "text";

export interface EditKey {
  kind: EditKind;
  id: string;
  field: EditField;
}

export const FIELD_LABELS: Record<EditField, string> = {
  title: "שם",
  description: "תיאור",
  summary: "תקציר",
  audience: "קהל היעד",
  author: "שם הכותב",
  image: "תמונת שער",
  public: "פרסום",
  order: "סדר",
  body: "תוכן",
  created: "מאמר חדש",
  text: "טקסט",
};

export const KIND_LABELS: Record<EditKind, string> = {
  track: "מסלול",
  module: "מודול",
  lesson: "שיעור",
  article: "מאמר",
  course: "קורס",
  sim: "סימולטור",
  site: "טקסט באתר",
};

export const editKey = (kind: EditKind, id: string, field: EditField) => `${kind}:${id}#${field}`;

const SEGMENTS: Record<EditKind, number> = { track: 1, module: 2, lesson: 3, article: 1, course: 1, sim: 1, site: 1 };

/** The parts of a key, or null when nothing on the site has such a key. */
export function parseKey(key: string): EditKey | null {
  const m = /^([a-z]+):([a-zA-Z0-9./-]{1,200})#([a-z]+)$/.exec(key);
  if (!m) return null;
  const [, kind, id, field] = m as unknown as [string, EditKind, string, EditField];
  if (!EDIT_KINDS.includes(kind) || !(FIELDS[kind] as readonly string[]).includes(field)) return null;
  if (kind === "site") return Object.hasOwn(SITE_TEXTS, id) ? { kind, id, field } : null;
  const parts = id.split("/");
  return parts.length === SEGMENTS[kind] && parts.every((p) => /^[a-z0-9-]{1,100}$/.test(p)) ? { kind, id, field } : null;
}

/** An address of a picture the site serves itself: its own files, or the media library. */
export const IMAGE_SRC = /^\/(?:images\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpe?g|svg)|media\/[0-9a-f-]{36})$/;
export const isImageSrc = (src: string) => IMAGE_SRC.test(src) && !src.includes("..");

const line = (max: number) =>
  z
    .string()
    .transform((s) => s.normalize("NFC").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, "השדה ריק").max(max, `הטקסט ארוך מדי, עד ${max} תווים`));

export const articleMetaSchema = z.object({
  title: line(160),
  summary: line(400),
  date: z.iso.date(),
  author: line(80),
  category: z.string().regex(/^[a-z0-9-]{1,60}$/),
});
export type ArticleMeta = z.infer<typeof articleMetaSchema>;

/** The shape of every field but "body", which is built on the server from the editor's document. */
export const VALUE_SCHEMAS: Record<Exclude<EditField, "body">, z.ZodType> = {
  title: line(160),
  description: line(600),
  summary: line(400),
  audience: line(120),
  author: line(80),
  image: z.string().refine(isImageSrc, "אפשר לבחור רק תמונה מהספרייה או מתמונות האתר"),
  public: z.boolean(),
  order: z.array(z.string().regex(/^[a-z0-9-]{1,100}$/)).max(500),
  created: articleMetaSchema,
  text: line(1000),
};

/** Same value? Whitespace at the ends and Unicode forms do not count. */
export function sameValue(a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => (typeof v === "string" ? v.normalize("NFC").replace(/\r\n/g, "\n").trim() : (v ?? null));
  const [x, y] = [norm(a), norm(b)];
  return x === y || stable(x) === stable(y);
}

/** jsonb does not keep the order of an object's keys. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p.localeCompare(q))) : x,
  );
