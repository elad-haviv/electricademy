import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { siteText } from "@/lib/edits/catalog";
import { baseItem } from "@/lib/edits/info";
import { editKey, FIELD_LABELS, KIND_LABELS, type EditField, type EditKind } from "@/lib/edits/keys";
import { resolveField } from "@/lib/edits/resolve";
import { readEdit } from "@/lib/edits/store";
import { getViewMode, isEditing } from "@/lib/session";
import { SITE_TEXTS, type SiteTextKey } from "@/lib/siteTexts";
import { InlineText } from "./InlineText";

type ShortField = Exclude<EditField, "public" | "order" | "body" | "created" | "image">;

/**
 * A short text of the site: plain text for everyone, and in edit mode a text the owner types over in place. `children`
 * is what the page shows now. Inside a link use CardLink, so that the text does not sit in the link itself.
 */
export async function EditText({ kind, id, field, always = false, children }: { kind: EditKind; id: string; field: ShortField; /** Also outside edit mode: a page of the management centre. */ always?: boolean; children: string }): Promise<ReactNode> {
  if (!(always ? !(await getViewMode()) : await isEditing())) return children;
  const key = editKey(kind, id, field);
  const edit = await readEdit(key);
  const draft = typeof edit?.draft === "string" ? edit.draft : null;
  // only a text that was changed can differ from the repository's
  const base = edit?.value != null ? ((await baseItem(kind, id))?.[field] ?? "") : null;
  const state = base === null ? "none" : resolveField(edit, base).state;
  const label = kind === "site" ? SITE_TEXTS[id as SiteTextKey].label : `${FIELD_LABELS[field]} ה${KIND_LABELS[kind]}: ${children}`;
  return (
    <InlineText
      {...{ id: key, label, live: children, state }}
      start={draft ?? children}
      hasDraft={draft !== null}
      base={state === "conflict" ? String(base) : null}
      revision={edit?.revision ?? 0}
    />
  );
}

/** A short text of the site itself (lib/siteTexts.ts). */
export async function SiteText({ k }: { k: SiteTextKey }) {
  return <EditText kind="site" id={k} field="text">{await siteText(k)}</EditText>;
}

/**
 * A link around a whole card. In edit mode the link lies under the card's texts, so a click on a text edits it and a
 * click anywhere else still opens the page.
 */
export async function CardLink({ href, label, className, children }: Pick<ComponentProps<typeof Link>, "className" | "children"> & { href: string; label: string }) {
  if (!(await isEditing())) {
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
