import { addMedia } from "@/lib/media";
import { MAX_UPLOAD } from "@/lib/mediaTypes";
import { canManage } from "@/lib/session";

/**
 * POST /api/media?name=<file name>, with the file itself as the body: adds a file to the media library.
 * A route and not a Server Action, because actions take at most 1 MB and tell nothing about the progress.
 */
export async function POST(request: Request) {
  const answer = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  // another site cannot send this header without the browser asking this one first
  if (request.headers.get("x-electricademy") !== "media") return answer(403, { error: "הבקשה לא הגיעה מהאתר." });
  if (!(await canManage())) return answer(401, { error: "צריך להתחבר שוב." });

  const tooBig = (limit: number) => answer(413, { error: `הקובץ גדול מדי. הגודל המרבי: ${Math.round(limit / 1024 / 1024)}MB.` });
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD.other || !request.body) return tooBig(MAX_UPLOAD.other);
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_UPLOAD.other) return tooBig(MAX_UPLOAD.other);
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.length > MAX_UPLOAD.image && !/^(%PDF-|.{4}ftyp)/s.test(bytes.toString("latin1", 0, 8))) return tooBig(MAX_UPLOAD.image);
  try {
    const result = await addMedia(new URL(request.url).searchParams.get("name") ?? "", bytes);
    return "error" in result ? answer(415, result) : answer(200, result);
  } catch (error) {
    console.error("[media] upload failed", error);
    return answer(500, { error: "ההעלאה נכשלה. אפשר לנסות שוב." });
  }
}
