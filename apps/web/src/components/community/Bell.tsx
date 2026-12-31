"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell as BellIcon } from "lucide-react";
import { cn } from "@electricademy/ui";
import { headerIconClass } from "@/components/headerIcon";
import type { Notice } from "@/lib/community/store";
import { BELL } from "./events";
import { NoticeItem } from "./NoticeItem";
import { ReadAll } from "./ReadAll";

const read = <T,>(path: string) =>
  fetch(path, { cache: "no-store" })
    .then((a) => (a.ok ? (a.json() as Promise<T>) : null))
    .catch(() => null);

/**
 * How many notifications wait, and the latest of them in a small panel under the bell. It asks by itself: the header is
 * not drawn again when a page changes.
 */
export function Bell() {
  const pathname = usePathname() ?? "/";
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  /** null = not read yet; what was read last stays while it is read again. */
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stale = false;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await read<{ unread: number }>("/api/community/unread");
      if (!stale && r) setN(r.unread);
    };
    void look();
    document.addEventListener("visibilitychange", look);
    window.addEventListener(BELL, look);
    return () => {
      stale = true;
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener(BELL, look);
    };
  }, [pathname]);

  async function load() {
    const r = await read<{ unread: number; notices: (Omit<Notice, "at"> & { at: string })[] }>("/api/community/notices");
    setFailed(!r);
    if (!r) return;
    setN(r.unread);
    setNotices(r.notices.map((x) => ({ ...x, at: new Date(x.at) })));
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const outside = (e: Event) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    // on a phone the panel is as wide as the header, which is what it is placed by there
    <div ref={root} className="sm:relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={n ? `התראות, ${n} חדשות` : "התראות"}
        title={open ? undefined : "התראות"}
        className={cn(headerIconClass, open && "bg-slate-100 dark:bg-slate-800")}
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
      >
        <BellIcon className="size-5" aria-hidden />
        {n > 0 && (
          <span aria-hidden className="absolute end-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
            {n > 9 ? "9+" : n}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label="התראות"
          tabIndex={-1}
          className="absolute top-full z-40 mt-2 flex max-h-[min(36rem,calc(100dvh-10rem))] flex-col overflow-hidden rounded-2xl bg-white text-start shadow-xl ring-1 ring-slate-200 outline-none max-sm:inset-x-2 sm:end-0 sm:w-96 md:max-h-[min(36rem,calc(100dvh-6rem))] dark:bg-slate-900 dark:ring-slate-700"
        >
          <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 ps-4 pe-2 dark:border-slate-800">
            <p className="text-lg font-bold">התראות</p>
            {notices?.some((x) => x.unread) && <ReadAll onDone={load} />}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {notices?.length ? (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {notices.map((x) => (
                  <NoticeItem key={x.id} n={x} onPick={close} />
                ))}
              </ul>
            ) : (
              <p role="status" className="px-4 py-8 text-center text-slate-700 dark:text-slate-300">
                {failed ? "לא הצלחנו לטעון את ההתראות. נסו שוב בעוד רגע." : notices ? "אין התראות. כאן יופיעו תגובות, תיוגים, וקורסים ומאמרים חדשים." : "טוען…"}
              </p>
            )}
          </div>
          <Link href="/notifications" prefetch={false} onClick={close} className="grid min-h-12 shrink-0 place-items-center border-t border-slate-200 font-semibold text-brand-700 hover:bg-slate-50 dark:border-slate-800 dark:text-brand-300 dark:hover:bg-slate-800/50">
            לכל ההתראות
          </Link>
        </div>
      )}
    </div>
  );
}
