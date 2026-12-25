"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Settings2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import type { EditKind } from "@/lib/edits/keys";
import { ItemDialog } from "./ItemDialog";
import { manageButtonClass } from "./ui";

/** Opens the dialog with everything that can be changed in one item. */
export function ItemButton({ kind, id, title, label, className }: { kind: EditKind; id: string; title: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={label ? undefined : `הגדרות: ${title}`}
        onClick={() => setOpen(true)}
        className={cn(manageButtonClass("outline"), !label && "w-11 px-0! shadow-sm", className)}
      >
        <Settings2 className="size-4 shrink-0" aria-hidden />
        {label}
      </button>
      {/* the button may sit in a heading or a list; the dialog must not */}
      {open && createPortal(<ItemDialog kind={kind} id={id} title={title} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
