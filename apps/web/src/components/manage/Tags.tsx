import { Badge } from "@electricademy/ui";
import { tagsOf } from "@/lib/edits/catalog";
import { editKey, PRICE_TAG } from "@/lib/edits/keys";
import { readEdit, readEdits } from "@/lib/edits/store";
import { seesHidden } from "@/lib/visibility";
import { TagEditor } from "./TagEditor";

interface TagsProps {
  kind: "track" | "article" | "course" | "sim";
  id: string;
  title: string;
  /** Who may enter. An article has none. */
  tier?: "free" | "pro";
  /** The tier can be changed from the site; otherwise the tag only says what is set elsewhere. */
  ownTier?: boolean;
  /** Other words than "Pro" for a paid item. */
  price?: string;
}

/** The tags of an item: whether it is free or Pro, and what the owner added. For the managers each has an x, with a + at the end. */
export async function Tags({ kind, id, title, tier, ownTier = false, price }: TagsProps) {
  const tags = await tagsOf(kind, id);
  const priceTag = tier && { text: tier === "pro" ? (price ?? "Pro") : "חינם", tone: tier === "pro" ? ("pro" as const) : ("success" as const) };
  if (!(await seesHidden())) {
    return (
      <>
        {tags.map((t) => (t !== PRICE_TAG ? <Badge key={t}>{t}</Badge> : priceTag ? <Badge key={t} tone={priceTag.tone}>{priceTag.text}</Badge> : null))}
      </>
    );
  }
  const used = [...(await readEdits()).edits].flatMap(([key, e]) => (key.endsWith("#tags") && Array.isArray(e.value) ? (e.value as string[]) : []));
  return (
    <TagEditor
      kind={kind}
      id={id}
      title={title}
      tags={tags}
      price={priceTag ?? null}
      tier={ownTier ? (tier ?? null) : null}
      revision={(await readEdit(editKey(kind, id, "tags")))?.revision ?? 0}
      tierRevision={(await readEdit(editKey(kind, id, "tier")))?.revision ?? 0}
      known={[...new Set(used)].filter((t) => t !== PRICE_TAG && !tags.includes(t)).slice(0, 20)}
    />
  );
}
