import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { NextApiRequest, NextApiResponse } from "next";
import { parseRange } from "@/lib/mediaTypes";
import { VIDEO_TYPES } from "@/lib/videoFiles";
import { readVideoLink, videoRoot } from "@/lib/videoLinks";

/**
 * Sends a file of a lesson video to whoever holds its signed address (lib/videoLinks.ts).
 * In pages/ on purpose: Next.js drops Content-Length from the answers of route handlers in app/, and the players of
 * iPhones need it, together with byte ranges, to play a film.
 */
export const config = { api: { responseLimit: false, externalResolver: true, bodyParser: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const none = (status: number) => res.status(status).setHeader("Cache-Control", "no-store").end();
  if (req.method !== "GET" && req.method !== "HEAD") return none(405);
  const parts = req.query.path;
  const link = readVideoLink(Array.isArray(parts) ? parts : []);
  if (!link) return none(404);
  const where = path.join(videoRoot(), link.track, link.module, link.file);
  const found = await stat(where).catch(() => null);
  if (!found?.size) return none(404);
  const { size } = found;

  res.setHeader("Content-Type", VIDEO_TYPES[link.ext]!);
  // no-transform: nobody on the way may compress it, which would take the length off again
  res.setHeader("Cache-Control", "private, max-age=86400, no-transform");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Accept-Ranges", "bytes");
  if (req.query.download !== undefined) {
    const name = String(req.query.name ?? "").replace(/[\\/:*?"<>|\p{Cc}]/gu, " ").slice(0, 150).trim() || link.file;
    res.setHeader("Content-Disposition", `attachment; filename="${link.module}-${link.file}"; filename*=UTF-8''${encodeURIComponent(`${name}.${link.ext}`)}`);
  }
  const range = parseRange(req.headers.range ?? null, size);
  if (range === "bad") {
    res.setHeader("Content-Range", `bytes */${size}`);
    return none(416);
  }
  const { start, end } = range ?? { start: 0, end: size - 1 };
  if (range) res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
  res.setHeader("Content-Length", end - start + 1);
  res.status(range ? 206 : 200);
  if (req.method === "HEAD") return res.end();
  // a player that jumps to another place hangs up in the middle, which is no error
  await pipeline(createReadStream(where, { start, end }), res).catch(() => {});
}
