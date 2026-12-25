import type { MediaItem } from "@/lib/media";
import { MAX_UPLOAD } from "@/lib/mediaTypes";

/** Longest side of a picture on the site: twice the width of a lesson, for sharp screens. */
const MAX_SIDE = 1600;

/**
 * Makes a picture ready for the site: turned the right way up, no larger than needed, and without the data a camera
 * adds to it (place, time, device), since only its pixels are kept.
 */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const make = (type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    const webp = await make("image/webp", 0.85);
    if (webp?.type === "image/webp") return webp;
    // Safari does not write WebP
    const png = await make("image/png");
    if (png && png.size < 400_000) return png;
    return (await make("image/jpeg", 0.85))!;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sends one file to the media library. `onProgress` gets 0 to 1. Rejects with a sentence for the owner. */
export async function uploadFile(file: File, onProgress: (part: number) => void, signal?: AbortSignal): Promise<MediaItem> {
  let body: Blob = file;
  if (file.type.startsWith("image/")) {
    body = await shrink(file).catch(() => {
      throw new Error("לא הצלחנו לפתוח את התמונה. אפשר לשמור אותה כ-JPG ולנסות שוב.");
    });
  } else if (!["application/pdf", "video/mp4"].includes(file.type)) {
    throw new Error("סוג הקובץ לא נתמך. אפשר להעלות תמונה, PDF או MP4.");
  }
  if (body.size > MAX_UPLOAD.other) {
    throw new Error(`הקובץ גדול מדי: ${Math.round(body.size / 1024 / 1024)}MB. הגודל המרבי: ${MAX_UPLOAD.other / 1024 / 1024}MB.`);
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/media?name=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("x-electricademy", "media");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status === 200 && xhr.response?.item ? resolve(xhr.response.item as MediaItem) : reject(new Error(xhr.response?.error ?? "ההעלאה נכשלה. אפשר לנסות שוב.")));
    xhr.onerror = () => reject(new Error("ההעלאה נקטעה. אפשר לנסות שוב."));
    xhr.onabort = () => reject(new Error("ההעלאה בוטלה."));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

export const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`);
