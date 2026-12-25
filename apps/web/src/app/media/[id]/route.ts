import { findMedia, readMediaPart } from "@/lib/media";
import { parseRange } from "@/lib/mediaTypes";

/** GET /media/<id>: a file of the media library. An id never gets other bytes, so browsers may keep it for good. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const file = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? await findMedia(id) : null;
  if (!file) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

  const headers: Record<string, string> = {
    "Content-Type": file.mime,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    // whatever is inside the file, it is shown and never run as a page of the site
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(withExtension(file.name, file.mime))}`,
    "Accept-Ranges": "bytes",
  };
  // browsers' own PDF viewers do not open a sandboxed document
  if (file.mime === "application/pdf") delete headers["Content-Security-Policy"];
  const range = parseRange(request.headers.get("range"), file.size);
  if (range === "bad") return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${file.size}` } });
  // Safari plays a film only from a server that sends parts of it; a player that gets less than it asked for goes on
  const start = range ? range.start : 0;
  const end = range ? Math.min(range.end, start + PART * 2 - 1) : file.size - 1;
  let at = start;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const part = at > end ? null : await readMediaPart(id, at, Math.min(PART, end - at + 1));
      if (!part?.length) return controller.close();
      at += part.length;
      controller.enqueue(new Uint8Array(part));
    },
  });
  return new Response(body, {
    status: range ? 206 : 200,
    headers: { ...headers, "Content-Length": String(end - start + 1), ...(range && { "Content-Range": `bytes ${start}-${end}/${file.size}` }) },
  });
}

/** Bytes that are read from the database at a time. */
const PART = 1024 * 1024;

const EXTENSIONS: Record<string, string> = { "image/webp": ".webp", "image/png": ".png", "image/jpeg": ".jpg", "application/pdf": ".pdf", "video/mp4": ".mp4" };
const withExtension = (name: string, mime: string) => name.replace(/\.[a-z0-9]{2,5}$/i, "") + (EXTENSIONS[mime] ?? "");
