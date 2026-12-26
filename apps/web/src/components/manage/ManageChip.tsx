"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Pencil, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { chip } from "@/components/categories/chip";
import { Modal } from "@/components/Modal";
import type { CategoryKind } from "@/lib/categories";
import { removeCategory, restoreCategories } from "@/lib/edits/actions";
import { notify, type InlineField } from "./inlineStore";
import { useTyping } from "./PencilText";
import { ManageButton, StatusLine, useAction } from "./ui";

/** A category in the row that filters by it. The tools show over its end when the mouse or the keyboard is on it, so its size stays. */
export function ManageChip({ kind, id, field, name, count, total = count, href, active }: { kind: CategoryKind; id: string; field: InlineField; name: string; count: number; /** Without the other filters of the page. */ total?: number; href: string; active: boolean }) {
  const { box, button, start } = useTyping(field);
  const [removing, setRemoving] = useState(false);
  if (box) return <span className={chip(false)}>{box}</span>;
  const tool = cn(
    "inline-flex size-6 items-center justify-center rounded-full",
    active ? "text-white hover:bg-white/20 dark:text-slate-900 dark:hover:bg-slate-900/10" : "text-violet-700 hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-violet-950",
  );
  return (
    <span className="group/chip relative inline-flex">
      <Link href={href} scroll={false} aria-current={active ? "true" : undefined} className={chip(active)}>
        {name} ({count})
      </Link>
      <span
        className={cn(
          "pointer-events-none absolute inset-y-px end-px flex items-center rounded-e-full ps-5 pe-1.5 opacity-0 group-has-[:focus-visible]/chip:pointer-events-auto group-has-[:focus-visible]/chip:opacity-100 group-hover/chip:pointer-events-auto group-hover/chip:opacity-100",
          active ? "bg-linear-to-l from-transparent to-slate-900 to-30% dark:to-white" : "bg-linear-to-l from-transparent to-white to-30% dark:to-slate-900",
        )}
      >
        <button ref={button} type="button" className={tool} aria-label={`עריכת ${field.label}`} title="שינוי השם" onClick={start}>
          <Pencil className="size-3.5" aria-hidden />
        </button>
        <button type="button" className={tool} aria-label={`מחיקת הקטגוריה: ${name}`} title="מחיקת הקטגוריה" onClick={() => setRemoving(true)}>
          <X className="size-4" aria-hidden />
        </button>
      </span>
      {removing && createPortal(<RemoveCategory kind={kind} id={id} name={name} count={total} onClose={() => setRemoving(false)} />, document.body)}
    </span>
  );
}

function RemoveCategory({ kind, id, name, count, onClose }: { kind: CategoryKind; id: string; name: string; count: number; onClose: () => void }) {
  const { busy, message, act } = useAction();
  const items = kind === "tracks" ? (count === 1 ? "המסלול שבה לא נמחק" : `${count} המסלולים שבה לא נמחקים`) : count === 1 ? "המאמר שבה לא נמחק" : `${count} המאמרים שבה לא נמחקים`;
  async function remove() {
    const r = await act(() => removeCategory(kind, id, name), () => null);
    if (!r) return;
    notify({ text: `הקטגוריה "${name}" נמחקה.`, undo: () => restoreCategories(kind, r.before, r.revision) });
    onClose();
  }
  return (
    <Modal title="למחוק את הקטגוריה?" onClose={onClose}>
      <div className="space-y-4 px-5 pb-5 leading-7">
        <p className="font-bold">{name}</p>
        <p>
          {items}. {count === 1 ? "הוא יופיע" : "הם יופיעו"} תחת &quot;נושאים נוספים&quot;, ואפשר לשייך {count === 1 ? "אותו" : "אותם"} לקטגוריה אחרת בניהול הקטגוריות. אפשר לבטל רק מיד אחרי המחיקה.
        </p>
        <div className="flex flex-wrap gap-2">
          <ManageButton look="solid" disabled={busy} onClick={remove}>
            {busy ? "מוחק..." : "מחיקת הקטגוריה"}
          </ManageButton>
          <ManageButton data-autofocus onClick={onClose}>
            לא למחוק
          </ManageButton>
        </div>
        <StatusLine message={message} />
      </div>
    </Modal>
  );
}
