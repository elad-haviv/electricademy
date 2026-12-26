import "server-only";
import fs from "node:fs";
import path from "node:path";
import { desc, eq, sql } from "drizzle-orm";
import { getDb, mediaFiles } from "@electricademy/db";
import { listArticles, getTracks } from "./edits/catalog";
import { itemHref, itemTitle, repositoryTexts } from "./edits/info";
import { parseKey } from "./edits/keys";
import { editsHolding } from "./edits/store";
import { sniff } from "./mediaTypes";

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

const FOLDERS: Record<string, string> = { airfield: "תאורת שדות תעופה", articles: "מאמרים", courses: "קורסים", labs: "מעבדות", legislation: "חוק ותקנות", tracks: "מסלולים" };

/** The site's own pictures, from public/images. They come with the code: they can be picked and not changed. */
export async function listSitePictures(): Promise<{ src: string; name: string }[]> {
  const root = path.join(process.cwd(), "public", "images");
  const base = fs.existsSync(root) ? root : path.join(process.cwd(), "apps", "web", "public", "images");
  const covers = new Map<string, string>();
  for (const t of await getTracks()) if (t.image) covers.set(t.image, t.title);
  for (const a of await listArticles()) if (a.image) covers.set(a.image, a.title);
  try {
    return fs
      .readdirSync(base, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.(webp|png|jpe?g)$/.test(e.name))
      .map((e) => `/images/${path.relative(base, path.join(e.parentPath, e.name)).split(path.sep).join("/")}`)
      .sort()
      .map((src) => ({ src, name: covers.get(src) ?? `${FOLDERS[src.split("/")[2] ?? ""] ?? "האתר"}: ${src.split("/").at(-1)}` }));
  } catch (error) {
    console.error("[media] could not list the site's pictures", error);
    return [];
  }
}
