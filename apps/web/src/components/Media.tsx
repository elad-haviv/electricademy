import { FileText } from "lucide-react";
import { cn } from "@electricademy/ui";
import type { MEDIA_KINDS, MEDIA_WIDTHS } from "@/lib/edits/mdx";

export interface MediaProps {
  /** An address of the media library (/media/<id>) or of the site's own pictures (/images/...). */
  src: string;
  kind?: (typeof MEDIA_KINDS)[number];
  /** What a picture or a film shows; for a file, the name on its link. */
  alt?: string;
  caption?: string;
  width?: (typeof MEDIA_WIDTHS)[number] | "";
}

const WIDTHS = { full: "max-w-full", medium: "max-w-md", small: "max-w-60" };

/** A picture, a film or a file inside a lesson or an article. */
export function Media({ src, kind = "image", alt = "", caption, width }: MediaProps) {
  if (kind === "file") {
    return (
      <p>
        <a href={src} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2">
          <FileText className="size-5 shrink-0" aria-hidden />
          {alt || "פתיחת הקובץ"}
        </a>
      </p>
    );
  }
  return (
    <figure className={cn("mx-auto my-6 w-fit", WIDTHS[width || "full"])}>
      {kind === "video" ? (
        <video src={src} controls playsInline preload="metadata" aria-label={alt || undefined} className="w-full rounded-xl bg-black" />
      ) : (
        // the size is not known here, and the file is already the right one
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="h-auto w-full rounded-xl" />
      )}
      {caption && <figcaption className="mt-2 text-center text-sm leading-6 text-slate-600 dark:text-slate-400">{caption}</figcaption>}
    </figure>
  );
}
