/** The kinds of files the media library takes, recognised by their first bytes. */

/** Largest upload, after the browser has made a picture smaller. */
export const MAX_UPLOAD = { image: 3 * 1024 * 1024, other: 40 * 1024 * 1024 };

export interface FileType {
  mime: "image/webp" | "image/png" | "image/jpeg" | "application/pdf" | "video/mp4";
  width?: number;
  height?: number;
}

export function sniff(b: Buffer): FileType | null {
  const ascii = (from: number, to: number) => b.toString("latin1", from, to);
  if (b.length < 32) return null;
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ...webpSize(b, ascii(12, 16)) };
  if (b.readUInt32BE(0) === 0x89504e47 && ascii(12, 16) === "IHDR") return { mime: "image/png", width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ...jpegSize(b) };
  if (ascii(0, 5) === "%PDF-") return { mime: "application/pdf" };
  if (ascii(4, 8) === "ftyp" && /^(isom|iso\d|mp4\d|avc1|M4V |MSNV|dash)/.test(ascii(8, 12))) return { mime: "video/mp4" };
  return null;
}

function webpSize(b: Buffer, chunk: string) {
  if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

function jpegSize(b: Buffer) {
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return {};
    const marker = b[i + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return {};
}

/** The part of a file that a "Range: bytes=a-b" header asks for; null = the whole file, "bad" = outside it. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | "bad" | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start > end || start >= size ? "bad" : { start, end };
}
