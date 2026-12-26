import "server-only";
import fs from "node:fs";
import path from "node:path";
import { desc, eq, sql } from "drizzle-orm";
import { LEGISLATION, readLegislationFigures } from "@electricademy/content";
import { getDb, mediaFiles } from "@electricademy/db";
import { AGL_IMAGES } from "@/components/airfield/images";
import { listArticles, getTracks } from "./edits/catalog";
import { itemHref, itemTitle, repositoryTexts } from "./edits/info";
import { parseKey } from "./edits/keys";
import { editsHolding } from "./edits/store";
import { sniff } from "./mediaTypes";
import { COURSES } from "./courses";
import { SITE_IMAGES } from "./siteTexts";

/** The media library: files the owner uploaded, kept in the database (table media_file). */
export interface MediaItem {
  id: string;
  /** Address of the file on the site. */
  src: string;
  name: string;
  alt: string;
  kind: "image" | "video" | "file";
  size: number;
  width: number | null;
  height: number | null;
  createdAt: string;
}

const columns = {
  id: mediaFiles.id,
  name: mediaFiles.name,
  alt: mediaFiles.alt,
  mime: mediaFiles.mime,
  size: mediaFiles.size,
  width: mediaFiles.width,
  height: mediaFiles.height,
  createdAt: mediaFiles.createdAt,
};
type Row = { [K in keyof typeof columns]: (typeof mediaFiles.$inferSelect)[K] };

export const mediaSrc = (id: string) => `/media/${id}`;
const kindOf = (mime: string): MediaItem["kind"] => (mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "file");
const toItem = ({ mime, createdAt, ...row }: Row): MediaItem => ({ ...row, src: mediaSrc(row.id), kind: kindOf(mime), createdAt: createdAt.toISOString() });

/** Every file, newest first, without its bytes. */
export async function listMedia(): Promise<MediaItem[]> {
  return (await getDb().select(columns).from(mediaFiles).orderBy(desc(mediaFiles.createdAt))).map(toItem);
}

/** What is known about a file, without its bytes. */
export async function findMedia(id: string) {
  const [row] = await getDb().select({ name: mediaFiles.name, mime: mediaFiles.mime, size: mediaFiles.size }).from(mediaFiles).where(eq(mediaFiles.id, id)).limit(1);
  return row ?? null;
}

/** Part of a file, so that a film is never in memory as a whole. */
export async function readMediaPart(id: string, start: number, length: number): Promise<Buffer> {
  const [row] = await getDb().select({ part: sql<Buffer>`substring(${mediaFiles.bytes} from ${start + 1}::int for ${length}::int)` }).from(mediaFiles).where(eq(mediaFiles.id, id)).limit(1);
  if (!row) throw new Error("The file is gone");
  return row.part;
}

/** Stores an uploaded file, or returns why not. The type is read from the bytes, never from what the browser says. */
export async function addMedia(name: string, bytes: Buffer): Promise<{ item: MediaItem } | { error: string }> {
  const type = sniff(bytes);
  if (!type) return { error: "סוג הקובץ לא נתמך. אפשר להעלות תמונה, PDF או MP4." };
  const clean = name.normalize("NFC").replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "קובץ";
  const [row] = await getDb()
    .insert(mediaFiles)
    .values({ name: clean, mime: type.mime, size: bytes.length, width: type.width ?? null, height: type.height ?? null, bytes })
    .returning(columns);
  return { item: toItem(row!) };
}

export async function setMediaAlt(id: string, alt: string, name: string): Promise<void> {
  await getDb().update(mediaFiles).set({ alt, name }).where(eq(mediaFiles.id, id));
}

/** The pages that hold a file, published or in a draft. */
export async function mediaUsage(id: string): Promise<{ title: string; href: string }[]> {
  const out = new Map<string, string>();
  for (const k of await editsHolding(mediaSrc(id))) {
    const key = parseKey(k);
    if (key) out.set(itemHref(key.kind, key.id), await itemTitle(key.kind, key.id));
  }
  // a text that was brought back into the repository
  for (const { kind, id: item, body } of repositoryTexts()) if (body.includes(mediaSrc(id))) out.set(itemHref(kind, item), await itemTitle(kind, item));
  return [...out].map(([href, title]) => ({ href, title }));
}

/** Deletes a file, or returns the pages that still hold it. */
export async function removeMedia(id: string): Promise<{ used: { title: string; href: string }[] } | null> {
  const used = await mediaUsage(id);
  if (used.length) return { used };
  await getDb().delete(mediaFiles).where(eq(mediaFiles.id, id));
  return null;
}

/** One of the site's own pictures. */
export interface SitePicture {
  src: string;
  name: string;
  /** What it shows, where the site says so. */
  alt: string;
  group: string;
}

/** Folders of public/images, in the order the library shows them. */
const FOLDERS: Record<string, string> = { "": "באנרים", tracks: "מסלולים", courses: "קורסים", articles: "מאמרים", airfield: "תאורת שדות תעופה", labs: "סימולטורים", legislation: "חוק ותקנות" };
const OTHER = "אחר";

/** Pictures whose name on the site is not written beside them in the content. */
const NAMES: Record<string, string> = {
  "articles/floating-supply-path": "זינה צפה: המעגל שנסגר דרך הקיבוליות",
  "articles/insulation-monitor-hakel": "משגוח בידוד בלוח (Mattesák, Wikimedia Commons, CC BY-SA 4.0)",
  "labs/agl-find-short": "תאורת מסלול: מציאת הקצר",
  "labs/agl-series": "תאורת מסלול: מעגל טורי",
  "labs/genset-explorer": "גנרטור דיזל בתלת־ממד",
  "labs/genset-simulator": "סימולטור גנרטור ו־ATS",
  "labs/hv-edu-lineup": "לוח מתח גבוה SM6",
  "labs/hv-edu-units": "יחידות תפקוד SM6",
  "labs/ladder-editor": "עורך הסולם",
  "labs/ladder-simulation": "סימולציה של תוכנית סולם",
  "labs/protect-rcd": "מפסק מגן",
  "labs/protect-tn": "איפוס (TN)",
};

/**
 * The site's own pictures: everything in public/images, so a picture that is added there is in the library too. They
 * come with the code: they can be picked and not changed. The photos inside the high-voltage course and the figures of
 * the licence exams are not here, because their addresses are open only to whoever may see them.
 */
export async function listSitePictures(): Promise<SitePicture[]> {
  const root = path.join(process.cwd(), "public", "images");
  const base = fs.existsSync(root) ? root : path.join(process.cwd(), "apps", "web", "public", "images");
  const names = new Map<string, string>();
  for (const t of await getTracks()) if (t.image) names.set(t.image, t.title);
  for (const c of COURSES) if (c.image) names.set(c.image, c.title);
  for (const a of await listArticles()) if (a.image) names.set(a.image, a.title);
  for (const b of Object.values(SITE_IMAGES)) if (!names.has(b.src)) names.set(b.src, b.label);
  for (const [k, name] of Object.entries(NAMES)) names.set(`/images/${k}.webp`, name);
  const alts = new Map<string, string>();
  for (const [name, image] of Object.entries(AGL_IMAGES)) alts.set(`/images/airfield/${name}.webp`, image.alt);
  for (const { slug } of LEGISLATION) {
    const { images = [], omitted = [] } = readLegislationFigures(slug);
    for (const f of [...images, ...omitted.flat()]) if (f) alts.set(`/images/legislation/${f.src}`, f.alt);
  }
  try {
    const order = Object.values(FOLDERS);
    return fs
      .readdirSync(base, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.(webp|png|jpe?g|svg)$/.test(e.name))
      .map((e) => path.relative(base, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
      .sort()
      .map((file): SitePicture => {
        const src = `/images/${file}`;
        const alt = alts.get(src) ?? "";
        return { src, alt, name: names.get(src) ?? (alt || file.split("/").at(-1)!), group: FOLDERS[file.includes("/") ? file.split("/")[0]! : ""] ?? OTHER };
      })
      .sort((a, b) => (order.indexOf(a.group) + 1 || 99) - (order.indexOf(b.group) + 1 || 99));
  } catch (error) {
    console.error("[media] could not list the site's pictures", error);
    return [];
  }
}
