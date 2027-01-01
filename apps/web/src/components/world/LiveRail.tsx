"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { isMoving, onMoving } from "@/lib/world/motion";
import { bolt } from "./lightning";
import { MotionButton } from "./MotionButton";

/**
 * A live line along the start edge of a list, with a node beside each `[data-node]` in it. The line is lit down to the
 * node before the first `data-node="off"`; with none, all of it is. Decoration only: what it says is said in the list too.
 * Only the part in view is drawn, so the list can be as long as it needs.
 */
export function LiveRail({ children, className, button = "top-0" }: { children: ReactNode; className?: string; /** Where its pause button is. */ button?: string }) {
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
    let nodes: number[] = [];
    /** The last node that is lit; -1 when none is. */
    let here = -1;
    const width = el.clientWidth;
    const scale = Math.min(2, window.devicePixelRatio);

    const measure = () => {
      const top = host.getBoundingClientRect().top;
      const marks = [...host.querySelectorAll<HTMLElement>("[data-node]")];
      nodes = marks.map((m) => {
        const r = m.getBoundingClientRect();
        return r.top - top + Math.min(r.height / 2, 24);
      });
      const off = marks.findIndex((m) => m.dataset.node === "off");
      here = off < 0 ? marks.length - 1 : off - 1;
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
      const first = nodes[0]!;
      const end = nodes.at(-1)!;
      const lit = here < 0 ? first : nodes[here]!;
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
      nodes.forEach((y, i) => {
        if (y < from - 20 || y > from + height + 20) return;
        const on = i <= here;
        c.beginPath();
        c.arc(x, y, 9, 0, 7);
        c.fillStyle = on ? live : paper;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = on ? paper : idle;
        c.stroke();
      });
    };

    const tick = (now: number) => {
      raf = visible && isMoving() ? requestAnimationFrame(tick) : 0;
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
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      size.disconnect();
      off();
      window.removeEventListener("scroll", onScroll);
    };
  }, [children]);

  return (
    <div ref={box} className={cn("relative ps-9 md:ps-14", className)}>
      <MotionButton className={cn("absolute end-0 z-10", button)} />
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
