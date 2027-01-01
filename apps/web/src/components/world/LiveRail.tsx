"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { isMoving, onMoving } from "@/lib/world/motion";
import { bolt } from "./lightning";
import { MotionButton } from "./MotionButton";

/** Not inside a closed <details>, but for its own summary. */
function seenIn(el: HTMLElement): boolean {
  for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) if (!d.open && !d.querySelector(":scope > summary")?.contains(el)) return false;
  return true;
}

/**
 * A live line along the start edge of a list, with a node beside each `[data-node]` in it: `""` was reached, `here` is
 * where the learner goes on, `ready` can be entered, `off` can't yet. `data-small` is a stop between two stations. The
 * line is lit down to the last node that was reached. Decoration only: what it says is said in the list too.
 * Only the part in view is drawn, so the list can be as long as it needs.
 */
export function LiveRail({ children, className, button = "top-0", calm = false }: { /** Beside something to read: it does not move, and needs no button. */ calm?: boolean; children: ReactNode; className?: string; /** Where its pause button is. */ button?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = box.current!;
    const el = canvas.current!;
    const c = el.getContext("2d");
    if (!c) return;
    let raf = 0;
    let last = 0;
    let visible = false;
    let nodes: { y: number; kind: string; small: boolean }[] = [];
    /** The last node that is lit; -1 when none is. */
    let here = -1;
    let width = 0;
    const scale = Math.min(2, window.devicePixelRatio);

    const measure = () => {
      // nothing while it stands in a closed panel
      width = el.clientWidth;
      const top = host.getBoundingClientRect().top;
      nodes = [...host.querySelectorAll<HTMLElement>("[data-node]")].filter(seenIn).map((m) => {
        const r = m.getBoundingClientRect();
        return { y: r.top - top + Math.min(r.height / 2, 24), kind: m.dataset.node!, small: m.dataset.small !== undefined };
      });
      here = nodes.reduce((last, n, i) => (n.kind === "" ? i : last), -1);
      // one who began is on the way to the next one
      const next = nodes.findIndex((n, i) => i > here && n.kind === "here");
      if (here >= 0 && next > 0 && nodes.slice(here + 1, next).every((n) => n.kind === "ready")) here = next;
      draw(last / 1000);
    };

    const draw = (time: number) => {
      const box = host.getBoundingClientRect();
      const from = Math.max(0, -box.top - 40);
      const height = Math.min(box.height - from, window.innerHeight + 80);
      if (height <= 0 || !nodes.length) return;
      const style = getComputedStyle(el);
      const live = style.color;
      const idle = style.borderTopColor;
      const paper = style.backgroundColor;
      if (el.height !== Math.round(height * scale)) {
        el.width = Math.round(width * scale);
        el.height = Math.round(height * scale);
        el.style.height = `${height}px`;
      }
      el.style.top = `${from}px`;
      c.setTransform(scale, 0, 0, scale, 0, -from * scale);
      c.clearRect(0, from, width, height);
      const x = width / 2;
      const first = nodes[0]!.y;
      const end = nodes.at(-1)!.y;
      const lit = here < 0 ? first : nodes[here]!.y;
      c.strokeStyle = idle;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, Math.max(first, from));
      c.lineTo(x, Math.min(end, from + height));
      c.stroke();
      // from a fixed step, so the filaments stay where they are while the page scrolls
      const start = first + Math.max(0, Math.floor((from - first) / 340) * 340);
      const stop = Math.min(lit, from + height + 20);
      if (stop > start) bolt(c, [x, start], [x, stop], live, time);
      nodes.forEach(({ y, kind, small }, i) => {
        if (y < from - 20 || y > from + height + 20) return;
        const now = kind === "here";
        const on = kind === "" && i <= here;
        c.beginPath();
        c.arc(x, y, small ? (now ? 8 : 6) : 10, 0, 7);
        c.fillStyle = now ? "#facc15" : on ? live : paper;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = now || on ? paper : kind === "ready" ? live : idle;
        c.stroke();
      });
    };

    const tick = (now: number) => {
      raf = visible && !calm && isMoving() ? requestAnimationFrame(tick) : 0;
      if (now - last < 33 || document.hidden) return;
      last = now;
      draw(now / 1000);
    };
    const run = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (visible) draw(last / 1000);
    };
    const seen = new IntersectionObserver((entries) => {
      visible = Boolean(entries.at(-1)?.isIntersecting);
      if (visible) run();
    });
    const size = new ResizeObserver(measure);
    seen.observe(host);
    size.observe(host);
    const off = onMoving(run);
    // also when it stands in a column that scrolls by itself
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      size.disconnect();
      off();
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [children, calm]);

  return (
    <div ref={box} className={cn("relative ps-9", !calm && "md:ps-14", className)}>
      {!calm && <MotionButton className={cn("absolute end-0 z-10", button)} />}
      {/* its colours are the theme's: the live line, the idle line (border) and the page (background) */}
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute -start-1.5 top-0 w-10 border-slate-300 bg-clip-text text-brand-600 [background-color:var(--color-slate-50)] dark:border-slate-700 dark:text-brand-400 dark:[background-color:var(--color-slate-950)]"
      />
      {children}
    </div>
  );
}
