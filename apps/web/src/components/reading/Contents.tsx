"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@electricademy/ui";
import type { Heading } from "@/lib/headings";

/** A heading counts as reached once it is this close to the top of the window, under the site header. */
const REACHED = 130;

/** The headings of the text beside it, with the one being read marked. */
export function Contents({ title, headings }: { title: string; headings: Heading[] }) {
  const [current, setCurrent] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let frame = 0;
    const find = () => {
      frame = 0;
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const reached = headings.filter((h) => (document.getElementById(h.id)?.getBoundingClientRect().top ?? Infinity) <= REACHED);
      setCurrent((atEnd ? headings : reached).at(-1)?.id ?? null);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(find);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings]);

  // A long list scrolls inside its column; keep the marked line in sight without moving the page.
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>("[aria-current]");
    const column = item?.closest<HTMLElement>("[data-reading-aside]");
    if (!item || !column) return;
    const [a, b] = [item.getBoundingClientRect(), column.getBoundingClientRect()];
    if (a.top < b.top) column.scrollTop -= b.top - a.top + 16;
    else if (a.bottom > b.bottom) column.scrollTop += a.bottom - b.bottom + 16;
  }, [current]);

  return (
    <nav aria-label={title}>
      <p className="mb-2 text-sm font-bold">{title}</p>
      <ol ref={list} className="border-s border-slate-200 text-sm leading-5 dark:border-slate-700">
        {headings.map((h) => {
          const here = h.id === current;
          return (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                aria-current={here ? "location" : undefined}
                className={cn(
                  "-ms-px block border-s-3 py-1.5 ps-3",
                  here
                    ? "border-spark-500 font-bold text-brand-800 dark:text-brand-200"
                    : "border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white",
                )}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
