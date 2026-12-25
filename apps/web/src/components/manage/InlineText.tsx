"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@electricademy/ui";
import { focusText, inlineStore, savedRevision, typeText, type InlineField } from "./inlineStore";

const useBrowserLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect;

/** A short text of the page that the owner types over where it stands. TextBar, at the bottom, saves it. */
export function InlineText(field: InlineField) {
  const { id, label, start, revision, hasDraft, state } = field;
  const conflict = state === "conflict";
  const ref = useRef<HTMLSpanElement>(null);
  const pending = useSyncExternalStore(inlineStore.subscribe, () => inlineStore.get().pending, () => inlineStore.getOnServer().pending).get(id);
  // React renders the text once; from there on the browser and the effect below own it
  const [first] = useState(start);

  useBrowserLayoutEffect(() => {
    const el = ref.current;
    if (!el || (!pending && revision < savedRevision(id))) return;
    const text = pending?.text ?? start;
    if (el.textContent !== text) el.textContent = text;
  }, [pending, start, revision, id]);

  // the bar offers what can be done with the text as it is now, also after a save that left the cursor in it
  const { live, base } = field;
  useEffect(() => {
    if (document.activeElement === ref.current) focusText({ id, label, start, live, hasDraft, state, base, revision });
  }, [id, label, start, live, hasDraft, state, base, revision]);
  const onFocus = useRef(start);

  return (
    <>
      <span
        ref={ref}
        role="textbox"
        tabIndex={0}
        aria-label={label}
        aria-multiline={false}
        data-inline-text
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck={false}
        onInput={(e) => typeText(field, e.currentTarget.textContent ?? "")}
        onFocus={(e) => {
          onFocus.current = e.currentTarget.textContent ?? "";
          focusText(field);
        }}
        onBlur={(e) => {
          if (!(e.relatedTarget as Element | null)?.closest("[data-edit-bar]")) focusText(null);
        }}
        // inside the heading of a module, a click or a space would also open and close it
        onClick={(e) => e.preventDefault()}
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            // Ctrl+Enter also saves: TextBar listens to it
            if (!e.ctrlKey && !e.metaKey) e.currentTarget.blur();
          } else if (e.key === "Escape") {
            // back to what it was when the cursor came in
            typeText(field, onFocus.current);
            e.currentTarget.blur();
          }
        }}
        className={cn(
          "relative z-[2] cursor-text rounded-sm whitespace-pre-wrap py-1 outline-1 outline-violet-600/40 outline-dashed hover:bg-violet-500/10 hover:outline-violet-600 focus:outline-2 focus:outline-violet-600 focus:outline-solid [.on-dark_&]:outline-violet-300/50 [.on-dark_&]:hover:outline-violet-300 [.on-dark_&]:focus:outline-violet-300",
          "empty:inline-block empty:min-h-[1em] empty:min-w-24",
          pending && "outline-amber-600! [.on-dark_&]:outline-amber-300!",
        )}
      >
        {first}
      </span>
      {(hasDraft || conflict) && (
        <button
          type="button"
          aria-label={`${conflict ? "בחירת נוסח" : "טיוטה"}: ${label}`}
          onClick={(e) => {
            e.preventDefault();
            focusText(field);
            // the bar with the choices is there after the next paint
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-edit-bar] button")?.focus());
          }}
          className="relative z-[2] ms-3 inline-block min-h-6 rounded-full bg-violet-100 px-2 py-0.5 align-middle text-xs font-bold tracking-normal text-violet-900 dark:bg-violet-950 dark:text-violet-200"
        >
          {conflict ? "יש שני נוסחים" : "טיוטה"}
        </button>
      )}
    </>
  );
}
