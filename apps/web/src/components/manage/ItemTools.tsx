import type { EditKind } from "@/lib/edits/keys";
import { seesHidden } from "@/lib/visibility";
import { ItemButton } from "./ItemButton";

/**
 * The settings button of one item (publicity, picture, order), for the site's managers only. Its texts are edited in place: EditText. Put it beside a card's link and never
 * inside it. `title` names the item for screen readers.
 */
export async function ItemTools({ kind, id, title, label, onImage, className }: { kind: EditKind; id: string; title: string; label?: string; /** It lies on a picture or a dark block. */ onImage?: boolean; className?: string }) {
  if (!(await seesHidden())) return null;
  return <ItemButton kind={kind} id={id} title={title} label={label} onImage={onImage} className={className} />;
}
