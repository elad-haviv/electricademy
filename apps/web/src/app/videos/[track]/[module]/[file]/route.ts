import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { isLessonPublic } from "@electricademy/content";
import { getModule } from "@/lib/edits/catalog";
import { parseRange } from "@/lib/mediaTypes";
import { parseVideoFile, UNIT_FILM, VIDEO_TYPES } from "@/lib/videoFiles";
import { videoAccess, videoRoot } from "@/lib/videos";
import { seesHidden } from "@/lib/visibility";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ track: string; module: string; file: string }> };
const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** The largest film; a unit of nine lessons is about 65 MB. */
const MAX_BYTES = 200 * 1024 * 1024;

/** GET /videos/<track>/<module>/<lesson>.mp4 (.jpg, .vtt), to whoever may read the lesson. `?download=1` saves it. */
export async function GET(request: Request, ctx: Context) {
  const { track: t, module: m, file } = await ctx.params;
  const name = parseVideoFile(t, m, file);
  const found = name && (await getModule(t, m));
  if (!name || !found) return missing();
  const { track, module } = found;
  const lesson = module.lessons.find((l) => l.slug === name.lesson);
  const open = name.lesson === UNIT_FILM ? module.lessons.every((l) => isLessonPublic(track, module, l)) : lesson && isLessonPublic(track, module, lesson);
  if (!open && !((lesson || name.lesson === UNIT_FILM) && (await seesHidden()))) return missing();
  if ((await videoAccess(track, module)) !== "ok") return missing();

  const where = path.join(videoRoot(), t, m, file);
  const size = (await stat(where).catch(() => null))?.size;
  if (!size) return missing();
  const headers: Record<string, string> = {
    "Content-Type": VIDEO_TYPES[name.ext]!,
    // for subscribers: their browser may keep it, a shared cache may not
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  if (new URL(request.url).searchParams.has("download")) {
    const title = `${module.title}${lesson ? ` - ${lesson.title}` : ""}.${name.ext}`.replace(/[\\/:*?"<>|]/g, " ");
    headers["Content-Disposition"] = `attachment; filename="${lesson?.slug ?? m}.${name.ext}"; filename*=UTF-8''${encodeURIComponent(title)}`;
  }
  const range = parseRange(request.headers.get("range"), size);
  if (range === "bad") return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body = Readable.toWeb(createReadStream(where, { start, end })) as unknown as ReadableStream<Uint8Array>;
  return new Response(body, {
    status: range ? 206 : 200,
    headers: { ...headers, "Content-Length": String(end - start + 1), ...(range && { "Content-Range": `bytes ${start}-${end}/${size}` }) },
  });
}

const hash = (s: string) => createHash("sha256").update(s).digest();
function mayUpload(request: Request): boolean {
  const token = process.env.VIDEO_UPLOAD_TOKEN;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return Boolean(token && token.length >= 32 && timingSafeEqual(hash(sent), hash(token)));
}

/** PUT, with the token in VIDEO_UPLOAD_TOKEN: scripts/upload-videos.mjs. Without a token set, nothing can be written. */
export async function PUT(request: Request, ctx: Context) {
  const { track, module, file } = await ctx.params;
  if (!mayUpload(request) || !parseVideoFile(track, module, file) || !(await getModule(track, module)) || !request.body) return missing();
  const dir = path.join(videoRoot(), track, module);
  await mkdir(dir, { recursive: true });
  // written beside and then renamed, so nobody is ever served half a film
  const part = path.join(dir, `.${randomUUID()}.part`);
  let bytes = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      bytes += chunk.length;
      done(bytes > MAX_BYTES ? new Error("too large") : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(request.body as unknown as WebStream), limit, createWriteStream(part));
    const expected = request.headers.get("x-file-size");
    if (!bytes || (expected && Number(expected) !== bytes)) throw new Error("incomplete");
    await rename(part, path.join(dir, file));
  } catch (error) {
    await rm(part, { force: true });
    return Response.json({ error: String(error) }, { status: 400 });
  }
  return Response.json({ bytes });
}
