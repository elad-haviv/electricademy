import type { ReactNode } from "react";
import type { EditKind } from "@/lib/edits/keys";
import { siteText } from "@/lib/edits/catalog";
import { isEditing } from "@/lib/session";
import type { SiteTextKey } from "@/lib/siteTexts";
import { ItemButton } from "./ItemButton";

/**
 * The edit button of one item, in edit mode only; nothing for anyone else. Put it beside a card's link and never
 * inside it. `title` names the item for screen readers.
 */
export async function ItemTools({ kind, id, title, label, className }: { kind: EditKind; id: string; title: string; label?: string; className?: string }) {
  if (!(await isEditing())) return null;
  return <ItemButton kind={kind} id={id} title={title} label={label} className={className} />;
}

/** A short text of the site itself (lib/siteTexts.ts), with a pencil beside it in edit mode. */
export async function SiteText({ k, plain = false }: { k: SiteTextKey; /** Inside a link: no pencil. */ plain?: boolean }): Promise<ReactNode> {
  const text = await siteText(k);
  if (plain) return text;
  return (
    <>
      {text}
      <ItemTools kind="site" id={k} title={text} className="ms-2 align-middle" />
    </>
  );
}
