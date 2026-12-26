import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { siteText } from "@/lib/edits/catalog";
import { baseItem } from "@/lib/edits/info";
import { editKey, FIELD_LABELS, KIND_LABELS, type EditField, type EditKind } from "@/lib/edits/keys";
import { resolveField } from "@/lib/edits/resolve";
import { readEdit } from "@/lib/edits/store";
import { SITE_TEXTS, type SiteTextKey } from "@/lib/siteTexts";
import { seesHidden } from "@/lib/visibility";
import type { InlineField } from "./inlineStore";
import { PencilText } from "./PencilText";

type ShortField = Exclude<EditField, "public" | "order" | "body" | "created" | "image" | "writer" | "tier" | "tags">;

/**
 * A short text of the site: plain text for everyone, and for the site's managers with a pencil that lets them type over
 * it in place. `children` is what the page shows now. Inside a link use CardLink, so that the pencil does not sit in the
 * link itself.
 */
export async function EditText({ kind, id, field, children }: { kind: EditKind; id: string; field: ShortField; children: string }): Promise<ReactNode> {
  if (!(await seesHidden())) return children;
  return <PencilText field={await inlineField(kind, id, field, children)}>{children}</PencilText>;
}

/** What the browser needs to edit a short text in place. `live` is what the page shows now. */
export async function inlineField(kind: EditKind, id: string, field: ShortField, live: string): Promise<InlineField> {
  const key = editKey(kind, id, field);
  const edit = await readEdit(key);
  const draft = typeof edit?.draft === "string" ? edit.draft : null;
  // only a text that was changed can differ from the repository's
  const base = edit?.value != null ? ((await baseItem(kind, id))?.[field] ?? "") : null;
  const state = base === null ? "none" : resolveField(edit, base).state;
  const label = kind === "site" ? SITE_TEXTS[id as SiteTextKey].label : `${FIELD_LABELS[field]} ה${KIND_LABELS[kind]}: ${live}`;
  return {
    id: key,
    label,
    live,
    state,
    start: draft ?? live,
    hasDraft: draft !== null,
    base: state === "conflict" ? String(base) : null,
    revision: edit?.revision ?? 0,
  };
}

/** A short text of the site itself (lib/siteTexts.ts). */
export async function SiteText({ k }: { k: SiteTextKey }) {
  return <EditText kind="site" id={k} field="text">{await siteText(k)}</EditText>;
}

/**
 * A link around a whole card. For the site's managers the link lies under the card's texts, so a click on a pencil edits
 * and a click anywhere else still opens the page.
 */
export async function CardLink({ href, label, className, children }: Pick<ComponentProps<typeof Link>, "className" | "children"> & { href: string; label: string }) {
  if (!(await seesHidden())) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <div className={cn("relative isolate", className)}>
      <Link href={href} aria-label={label} className="absolute inset-0 z-[1] rounded-[inherit]" />
      {children}
    </div>
  );
}
