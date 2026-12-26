import { z } from "zod";
import { SITE_IMAGES, SITE_TEXTS, type SiteTextKey } from "../siteTexts";

/**
 * What the owner can change from inside the site, and the key each change is stored under:
 * "<kind>:<id>#<field>", e.g. "lesson:basics/circuits/ohms-law#title". Browser-safe.
 * See docs/ARCHITECTURE.md, "Editing from the site".
 */
export const EDIT_KINDS = ["track", "module", "lesson", "article", "course", "sim", "site", "banner"] as const;
export type EditKind = (typeof EDIT_KINDS)[number];

export const FIELDS = {
  track: ["title", "description", "audience", "image", "public", "order", "tier", "tags"],
  module: ["title", "description", "public", "order"],
  lesson: ["title", "summary", "public", "body"],
  article: ["title", "summary", "author", "writer", "image", "public", "body", "created", "tags"],
  course: ["title", "description", "image", "public", "tags"],
  sim: ["title", "description", "public", "tier", "tags"],
  site: ["text"],
  banner: ["image"],
} as const satisfies Record<EditKind, readonly string[]>;
export type EditField = "title" | "description" | "summary" | "audience" | "author" | "writer" | "image" | "public" | "order" | "body" | "created" | "text" | "tier" | "tags";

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
  writer: "כותב המאמר",
  image: "תמונת שער",
  public: "פרסום",
  order: "סדר",
  body: "תוכן",
  created: "מאמר חדש",
  text: "טקסט",
  tier: "גישה",
  tags: "תגיות",
};

export const KIND_LABELS: Record<EditKind, string> = {
  track: "מסלול",
  module: "מודול",
  lesson: "שיעור",
  article: "מאמר",
  course: "קורס",
  sim: "סימולטור",
  site: "טקסט באתר",
  banner: "תמונה של עמוד",
};

export const editKey = (kind: EditKind, id: string, field: EditField) => `${kind}:${id}#${field}`;

/** A heading of a text, by its place there. Not a stored edit: it is saved into the text itself (saveHeading). */
export const headingKey = (kind: "lesson" | "article", id: string, index: number) => `${kind}:${id}#heading/${index}`;

export function parseHeadingKey(key: string): { kind: "lesson" | "article"; id: string; index: number } | null {
  const m = /^(lesson|article):([a-zA-Z0-9./-]{1,200})#heading\/(\d{1,3})$/.exec(key);
  return m && { kind: m[1] as "lesson" | "article", id: m[2]!, index: Number(m[3]) };
}

/** The name of a category, by its id. Saved into the division (lib/categoryStore.ts). */
export const categoryKey = (kind: "tracks" | "articles", id: string) => `category:${kind}/${id}`;

export function parseCategoryKey(key: string): { kind: "tracks" | "articles"; id: string } | null {
  const m = /^category:(tracks|articles)\/([a-z0-9-]{1,100})$/.exec(key);
  return m && { kind: m[1] as "tracks" | "articles", id: m[2]! };
}

/** Texts that are part of something larger: saved by what they said before (saveNamed), and with no draft of their own. */
export const isNamed = (key: string) => parseHeadingKey(key) !== null || parseCategoryKey(key) !== null;

const SEGMENTS: Record<EditKind, number> = { track: 1, module: 2, lesson: 3, article: 1, course: 1, sim: 1, site: 1, banner: 1 };

/** The parts of a key, or null when nothing on the site has such a key. */
export function parseKey(key: string): EditKey | null {
  const m = /^([a-z]+):([a-zA-Z0-9./-]{1,200})#([a-z]+)$/.exec(key);
  if (!m) return null;
  const [, kind, id, field] = m as unknown as [string, EditKind, string, EditField];
  if (!EDIT_KINDS.includes(kind) || !(FIELDS[kind] as readonly string[]).includes(field)) return null;
  if (kind === "site") return Object.hasOwn(SITE_TEXTS, id) ? { kind, id, field } : null;
  if (kind === "banner") return Object.hasOwn(SITE_IMAGES, id) ? { kind, id, field } : null;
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
  writer: z.string().max(64).optional(),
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
  /** The id of a user; "" is the site's team. Whether there is such a writer is checked on saving. */
  writer: z.string().regex(/^[a-zA-Z0-9_-]{0,64}$/),
  /** "" is no picture at all. */
  image: z.string().refine((src) => src === "" || isImageSrc(src), "אפשר לבחור רק תמונה מהספרייה או מתמונות האתר"),
  public: z.boolean(),
  order: z.array(z.string().regex(/^[a-z0-9-]{1,100}$/)).max(500),
  created: articleMetaSchema,
  text: line(1000),
  tier: z.enum(["free", "pro"]),
  tags: z
    .array(line(30))
    .max(8, "אפשר עד 8 תגיות")
    .refine((t) => new Set(t).size === t.length, "התגית הזאת כבר קיימת")
    .refine((t) => !t.some(isPriceWord), "\"Pro\" ו\"חינם\" מופיעות לפי מה שהוגדר בגישה לתוכן, ואי אפשר להקליד אותן כתגית"),
};

/** The address of a link out of the site. "https://" may be left out when typing. */
const address = line(500)
  .transform((v) => (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(v) ? v : `https://${v}`))
  .refine((v) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v) && URL.canParse(v), "זו לא כתובת תקינה של אתר");

/** What may be saved in a field. */
export function valueSchema({ kind, id, field }: { kind: EditKind; id: string; field: Exclude<EditField, "body"> }): z.ZodType {
  const isAddress = kind === "site" && "isAddress" in SITE_TEXTS[id as SiteTextKey];
  return isAddress ? address : VALUE_SCHEMAS[field];
}

/** Stands in the list of tags for the one that says who may enter: "Pro" or "חינם", by the item's own access. */
export const PRICE_TAG = "@price";
/** Typed by hand they could say the opposite of what the visitor finds. */
export const isPriceWord = (tag: string) => /^(pro|פרו|חינם|free)$/i.test(tag.trim());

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
