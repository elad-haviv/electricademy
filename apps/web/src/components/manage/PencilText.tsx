"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { cn } from "@electricademy/ui";
import { InlineText } from "./InlineText";
import { inlineStore, savedRevision, type InlineField } from "./inlineStore";
import { pencilClass, rowToolClass } from "./styles";

/** Whether a text is being typed over now, and the text box while it is. */
export function useTyping(field: InlineField) {
  const [open, setOpen] = useState(false);
  const pending = useSyncExternalStore(inlineStore.subscribe, () => inlineStore.get().pending, () => inlineStore.getOnServer().pending).has(field.id);
  // after a save the typed text stays until the page has the new one
  const editing = open || pending || savedRevision(field.id) > field.revision;
  // a save, or an undo, ends the typing; what was typed while it ran keeps it open
  const revision = savedRevision(field.id);
  const [seen, setSeen] = useState(revision);
  if (revision !== seen) {
    setSeen(revision);
    if (!pending) setOpen(false);
  }
  const button = useRef<HTMLButtonElement>(null);
  const byKeyboard = useRef(false);

  useEffect(() => {
    if (editing || !byKeyboard.current) return;
    byKeyboard.current = false;
    button.current?.focus();
  }, [editing]);

  const box = editing && (
    <span
      onKeyDown={(e) => {
        byKeyboard.current = e.key === "Enter" || e.key === "Escape";
      }}
      onBlur={(e) => {
        const to = e.relatedTarget as Element | null;
        if (!e.currentTarget.contains(to) && !to?.closest("[data-edit-bar]")) setOpen(false);
      }}
    >
      <InlineText {...field} autoFocus={open} />
    </span>
  );
  /** `button` gets the focus back when the typing ends from the keyboard. */
  return { box, button, start: () => setOpen(true) };
}

/**
 * A short text with a pencil beside it: a click on the pencil makes the text itself editable, with the cursor in it.
 * `children` is how the page shows the text the rest of the time. In a `row` of a list the pencil stands in a column
 * of its own; otherwise it follows the last word.
 */
export function PencilText({ field, row = false, children }: { field: InlineField; row?: boolean; children: ReactNode }) {
  const { box, button, start } = useTyping(field);
  const waiting = field.state === "conflict" ? "יש שני נוסחים" : field.hasDraft ? "יש טיוטה" : null;
  const pencil = !box && (
    <button
      ref={button}
      type="button"
      data-pencil
      aria-label={`עריכת ${field.label}${waiting ? ` (${waiting})` : ""}`}
      title={waiting ?? "עריכה"}
      onClick={start}
      className={cn(row ? rowToolClass : pencilClass, "relative z-[2]")}
    >
      <Pencil className="size-3.5" aria-hidden />
      {waiting && <span className="absolute end-0.5 top-0.5 size-2 rounded-full bg-amber-500" aria-hidden />}
    </button>
  );
  if (row) {
    return (
      <>
        <div className={cn("min-w-0 flex-1", box && "px-1 py-2")}>{box || children}</div>
        {pencil}
      </>
    );
  }
  return (
    <>
      {box || children}
      {/* never alone on a line */}
      {pencil && <span className="whitespace-nowrap">{"\u2060"}{pencil}</span>}
    </>
  );
}
