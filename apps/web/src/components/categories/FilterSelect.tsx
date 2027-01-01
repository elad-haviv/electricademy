"use client";

import { startTransition, useEffect, useId, useOptimistic, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@electricademy/ui";
import { filterArrow, filterPill, menuCheck, menuPanel, menuPlace, menuRow } from "./chip";

interface Option {
  key: string;
  name: string;
  /** Shown beside the name. */
  count?: number;
  href: string;
}

const MIN_WIDTH = 224;

/**
 * A filter of the page as a drop-down menu, where a row of chips would take too much room. The first option is the one
 * that filters nothing. The list looks like the managers' ListMenu; the focus stays on the button while it is open.
 */
export function FilterSelect({ label, value, options }: { label: string; value: string; options: Option[] }) {
  const router = useRouter();
  const [shown, show] = useOptimistic(value);
  const [at, setAt] = useState<{ top: number; left: number; width: number } | null>(null);
  /** The option that the keyboard is on. */
  const [on, setOn] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", time: 0 });
  const id = useId();
  const chosen = Math.max(0, options.findIndex((o) => o.key === shown));
  const current = options[chosen]!;
  const open = at !== null;

  function toggle() {
    if (open) return setAt(null);
    setOn(chosen);
    setAt(menuPlace(button.current!, Math.max(MIN_WIDTH, button.current!.offsetWidth)));
  }
  function choose(option: Option) {
    setAt(null);
    if (option.key === shown) return;
    startTransition(() => {
      show(option.key);
      router.push(option.href, { scroll: false });
    });
  }

  useEffect(() => {
    if (!open) return;
    list.current?.scrollIntoView({ block: "nearest" });
    const width = document.documentElement.clientWidth;
    const resized = () => {
      if (document.documentElement.clientWidth !== width) setAt(null);
    };
    // Safari does not focus a button that is clicked, so a blur is not enough
    const outside = (e: Event) => {
      const to = e.target as Node;
      if (!list.current?.contains(to) && !button.current?.contains(to)) setAt(null);
    };
    window.addEventListener("resize", resized);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("resize", resized);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[on]?.scrollIntoView({ block: "nearest" });
  }, [open, on]);

  function onKeyDown(e: KeyboardEvent) {
    const last = options.length - 1;
    const steps: Record<string, number> = { ArrowDown: Math.min(last, on + 1), ArrowUp: Math.max(0, on - 1), Home: 0, End: last };
    if (e.key in steps) {
      e.preventDefault();
      if (open) setOn(steps[e.key]!);
      else toggle();
    } else if (open && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      choose(options[on]!);
    } else if (open && e.key === "Escape") {
      e.stopPropagation();
      setAt(null);
    } else if (open && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // typing goes to the option that starts with what was typed
      const text = (e.timeStamp - typed.current.time < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, time: e.timeStamp };
      const found = options.findIndex((o) => o.name.toLowerCase().startsWith(text));
      if (found >= 0) setOn(found);
    }
  }

  const active = chosen !== 0;
  return (
    <>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${on}` : undefined}
        onClick={toggle}
        onKeyDown={onKeyDown}
        onBlur={() => setAt(null)}
        className={cn(filterPill(active), "gap-2 ps-4 pe-3")}
      >
        <span className="truncate">{current.count === undefined ? current.name : `${current.name} (${current.count})`}</span>
        <ChevronDown className={filterArrow(active)} aria-hidden />
      </button>
      {at &&
        createPortal(
          // a press must not take the focus from the button
          <ul ref={list} id={id} role="listbox" aria-label={label} style={at} onMouseDown={(e) => e.preventDefault()} className={cn(menuPanel, "max-h-[min(30rem,60dvh)] overflow-y-auto")}>
            {options.map((o, i) => (
              <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={i === chosen} onClick={() => choose(o)} onMouseMove={() => setOn(i)} className={cn(menuRow, i === on && "bg-slate-100 dark:bg-slate-700", i === chosen && "picked")}>
                <Check className={menuCheck(i === chosen)} aria-hidden />
                <span className="min-w-0 break-words">{o.name}</span>
                {o.count !== undefined && (
                  <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                    {o.count}
                    <span className="sr-only"> מסלולים</span>
                  </span>
                )}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
