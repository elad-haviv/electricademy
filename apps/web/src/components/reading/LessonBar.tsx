"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** How much of the lesson was read, as current along the bottom of the lesson's bar. Decoration: the page's own scroll bar says it too. */
export function ReadLine() {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const text = document.querySelector("[data-lesson-text]")?.getBoundingClientRect();
      if (!text || !line.current) return;
      const way = text.height - window.innerHeight * 0.6;
      const read = way > 0 ? Math.max(0, Math.min(1, (120 - text.top) / way)) : 1;
      line.current.style.transform = `scaleX(${read})`;
    };
    const later = () => {
      frame ||= requestAnimationFrame(draw);
    };
    later();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
    };
  });
  return <div ref={line} aria-hidden className="absolute inset-x-0 -bottom-px h-[3px] origin-right scale-x-0 bg-brand-400 shadow-[0_0_10px_1px] shadow-brand-500" />;
}

/** The outline: a column beside the lesson on a computer, and a panel that a button opens on a smaller screen. */
export function OutlinePanel({ id, children }: { id: string; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  // a long outline opens at the lesson that is read
  const find = () => {
    const el = panel.current!;
    const here = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (here) el.scrollTop += here.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight / 3;
  };
  useEffect(find, []);
  // turned to a width where it is a column: an open panel would leave the page dimmed
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => wide.matches && panel.current?.matches(":popover-open") && panel.current.hidePopover();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);
  return (
    <div
      ref={panel}
      id={id}
      popover="auto"
      data-reading-aside
      onToggle={(e) => e.newState === "open" && find()}
      onClick={(e) => (e.target as HTMLElement).closest("a") && panel.current!.matches(":popover-open") && panel.current!.hidePopover()}
      className="night inset-y-0 start-0 end-auto m-0 h-dvh max-h-none w-[min(22rem,88vw)] overflow-y-auto overscroll-contain bg-slate-950 p-5 backdrop:bg-black/60 lg:sticky lg:top-14 lg:col-start-1 lg:row-start-1 lg:block lg:h-[calc(100dvh-3.5rem)] lg:w-auto lg:border-e lg:border-slate-800"
    >
      <button type="button" popoverTarget={id} popoverTargetAction="hide" aria-label="סגירת תוכן המסלול" className="float-end grid size-11 place-items-center rounded-lg hover:bg-slate-800 lg:hidden">
        <X className="size-5" aria-hidden />
      </button>
      {children}
    </div>
  );
}
