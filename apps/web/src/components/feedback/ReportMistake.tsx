"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Flag } from "lucide-react";
import { cn } from "@electricademy/ui";
import { XP_KINDS } from "@/lib/xp";
import { readDraft } from "./draft";
import { ReportDialog } from "./ReportButton";
import type { Marked } from "./ReportForm";
import { readMarked } from "./selection";

/**
 * The way to report a mistake, at the end of a content. Everything above it in the page is the content: marking words
 * there offers to report them. With a mouse the offer is beside the words. On a touch screen it is at the bottom, away from
 * the phone's own menu.
 */
export function ReportMistake({ about, marking = true, className }: { about: string; /** Offer to report marked words. */ marking?: boolean; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<{ marked?: Marked } | null>(null);
  const [offer, setOffer] = useState<{ marked: Marked; at: { top: number; left: number } | null } | null>(null);

  // back from signing in
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft is in the browser only
    if (readDraft(about)?.resume) setOpen({});
  }, [about]);

  useEffect(() => {
    if (!marking) return;
    let timer = 0;
    let pressed = false;
    const look = () => {
      clearTimeout(timer);
      // a phone drops the selection as the button is touched, before the press arrives
      timer = window.setTimeout(() => {
        if (pressed) return;
        const found = row.current && readMarked(row.current);
        if (!found) return setOffer(null);
        const fine = window.matchMedia("(pointer: fine)").matches;
        const { rect } = found;
        setOffer({
          marked: found.marked,
          at: fine ? { top: rect.bottom + window.scrollY + 8, left: Math.min(Math.max(rect.left + rect.width / 2, 90), document.documentElement.clientWidth - 90) + window.scrollX } : null,
        });
      }, 350);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pressed = true;
    };
    const up = () => {
      if (pressed) look();
      pressed = false;
    };
    document.addEventListener("selectionchange", look);
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", look);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
    };
  }, [marking]);

  return (
    <>
      <div ref={row} data-report className={cn("mt-10 flex flex-wrap items-center gap-x-2 border-t border-slate-200 pt-3 text-sm text-slate-600 print:hidden dark:border-slate-800 dark:text-slate-400", className)}>
        <Flag className="size-4" aria-hidden />
        <span>מצאתם טעות?</span>
        <button ref={button} type="button" aria-haspopup="dialog" onClick={() => setOpen({})} className="min-h-11 cursor-pointer font-bold text-brand-700 underline underline-offset-4 dark:text-brand-300">
          ספרו לנו
        </button>
        <span>
          על דיווח שיתקבל תקבלו <bdi>{XP_KINDS.feedback} XP</bdi>.
        </span>
      </div>
      {/* outside the text, whose sheet would move it */}
      {offer &&
        !open &&
        createPortal(
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setOpen({ marked: offer.marked });
            setOffer(null);
          }}
          style={offer.at ?? undefined}
          className={cn(
            "z-40 inline-flex cursor-pointer items-center gap-2 rounded-full bg-slate-900 text-sm font-bold text-white shadow-lg ring-1 ring-white/20 hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200",
            offer.at ? "absolute min-h-9 -translate-x-1/2 px-3.5" : "fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-1/2 min-h-11 -translate-x-1/2 px-5",
          )}
        >
          <Flag className="size-4" aria-hidden />
          דיווח על טעות
        </button>,
          document.body,
        )}
      {open && <ReportDialog about={about} marked={open.marked} returnFocus={button} onClose={() => setOpen(null)} />}
    </>
  );
}
