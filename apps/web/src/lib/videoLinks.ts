import { createHmac, timingSafeEqual } from "node:crypto";
import { parseVideoFile } from "./videoFiles";

/**
 * Signed addresses of the video files: /api/videos/<expiry>.<signature>/<track>/<module>/<lesson>/<mp4 ...>. A page that may show a
 * film signs its address, and whoever holds the address can fetch that one file until it expires. So the players of
 * phones, which fetch films by themselves, do not depend on the session. Free of React, for the pages/api route too.
 *
 * The address must not end in ".mp4" or ".jpg": Cloudflare takes such an address for a file it may keep, and answers the
 * first range request for it with the whole file and 200 instead of 206. An iPhone then refuses to play the film.
 */
export const videoRoot = () => process.env.VIDEO_DIR ?? "/app/videos";

const DAY = 86_400;

function sign(expires: number, track: string, module: string, file: string): Buffer | null {
  const secret = process.env.VIDEO_UPLOAD_TOKEN || process.env.AUTH_SECRET;
  // the name in front keeps the signature from meaning anything elsewhere
  return secret ? createHmac("sha256", secret).update(`video-link:${expires}/${track}/${module}/${file}`).digest() : null;
}

/** Valid for one to two days. The same all day, so that a page that is drawn again does not restart its film. */
export function videoLink(track: string, module: string, file: string, now = Date.now()): string {
  const expires = (Math.floor(now / 1000 / DAY) + 2) * DAY;
  return `/api/videos/${expires}.${sign(expires, track, module, file)?.toString("base64url") ?? ""}/${track}/${module}/${file.replace(".", "/")}`;
}

/** The file that the parts of an address stand for; null when it is not one, was not signed here or has expired. */
export function readVideoLink(parts: readonly string[], now = Date.now()): { track: string; module: string; file: string; ext: string } | null {
  const [pass = "", track = "", module = "", lesson = "", ext = "", ...rest] = parts;
  const file = `${lesson}.${ext}`;
  const [, expires, signature] = /^(\d{1,12})\.([\w-]{43})$/.exec(pass) ?? [];
  const name = parseVideoFile(track, module, file);
  if (rest.length || !expires || !signature || !name || Number(expires) * 1000 < now) return null;
  const expected = sign(Number(expires), track, module, file);
  const given = Buffer.from(signature, "base64url");
  return expected && given.length === expected.length && timingSafeEqual(given, expected) ? { track, module, file, ext: name.ext } : null;
}
