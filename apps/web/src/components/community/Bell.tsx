"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell as BellIcon } from "lucide-react";

const NAME = "community:notices";
export const refreshBell = () => void window.dispatchEvent(new Event(NAME));

/** How many notifications wait. It asks by itself: the header is not drawn again when a page changes. */
export function Bell() {
  const pathname = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    let stale = false;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await fetch("/api/community/unread", { cache: "no-store" }).then((a) => (a.ok ? (a.json() as Promise<{ unread: number }>) : null)).catch(() => null);
      if (!stale && r) setN(r.unread);
    };
    void look();
    document.addEventListener("visibilitychange", look);
    window.addEventListener(NAME, look);
    return () => {
      stale = true;
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener(NAME, look);
    };
  }, [pathname]);
  return (
    <Link href="/notifications" prefetch={false} aria-label={n ? `התראות, ${n} חדשות` : "התראות"} title="התראות" className="relative grid size-11 shrink-0 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
      <BellIcon className="size-5" aria-hidden />
      {n > 0 && (
        <span aria-hidden className="absolute end-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </Link>
  );
}
