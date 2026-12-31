import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { getModule } from "@/lib/edits/catalog";
import { parseVideoFile } from "@/lib/videoFiles";
import { videoRoot } from "@/lib/videoLinks";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ track: string; module: string; file: string }> };
const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** The largest film; a unit of nine lessons is about 65 MB. */
const MAX_BYTES = 200 * 1024 * 1024;

const hash = (s: string) => createHash("sha256").update(s).digest();
function mayUpload(request: Request): boolean {
  const token = process.env.VIDEO_UPLOAD_TOKEN;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return Boolean(token && token.length >= 32 && timingSafeEqual(hash(sent), hash(token)));
}

/** PUT /videos/<track>/<module>/<file>, with the token in VIDEO_UPLOAD_TOKEN: scripts/upload-videos.mjs. Without a token set, nothing can be written. Watching goes through pages/api/videos. */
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
