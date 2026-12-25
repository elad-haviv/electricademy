import { readMedia } from "@/lib/media";
import { parseRange } from "@/lib/mediaTypes";

/** GET /media/<id>: a file of the media library. An id never gets other bytes, so browsers may keep it for good. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const file = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? await readMedia(id) : null;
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
  // Safari plays a film only from a server that sends parts of it
  const body = new Uint8Array(range ? file.bytes.subarray(range.start, range.end + 1) : file.bytes);
  return new Response(body, {
    status: range ? 206 : 200,
    headers: { ...headers, "Content-Length": String(body.length), ...(range && { "Content-Range": `bytes ${range.start}-${range.end}/${file.size}` }) },
  });
}

const EXTENSIONS: Record<string, string> = { "image/webp": ".webp", "image/png": ".png", "image/jpeg": ".jpg", "application/pdf": ".pdf", "video/mp4": ".mp4" };
const withExtension = (name: string, mime: string) => name.replace(/\.[a-z0-9]{2,5}$/i, "") + (EXTENSIONS[mime] ?? "");
