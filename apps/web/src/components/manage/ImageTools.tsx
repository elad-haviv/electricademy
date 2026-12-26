import { cn } from "@electricademy/ui";
import { itemTitle } from "@/lib/edits/info";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import type { SiteImageKey } from "@/lib/siteTexts";
import { seesHidden } from "@/lib/visibility";
import { ImageButtons } from "./ImageButtons";

/** What a picture belongs to: an item with a picture of its own, or a page of the site (SITE_IMAGES). */
export type ImageOf = { kind: "track" | "article" | "course"; id: string } | { kind: "banner"; id: SiteImageKey };

/** Changes the picture of a dark block or takes it off, for the site's managers. `shown`: there is a picture now. */
export async function ImageTools({ kind, id, shown, className }: ImageOf & { shown: boolean; className?: string }) {
  if (!(await seesHidden())) return null;
  const key = editKey(kind, id, "image");
  return (
    <div className={cn("flex gap-1.5", className)}>
      <ImageButtons fieldKey={key} name={await itemTitle(kind, id)} revision={(await readEdit(key))?.revision ?? 0} shown={shown} onCards={kind !== "banner"} />
    </div>
  );
}
