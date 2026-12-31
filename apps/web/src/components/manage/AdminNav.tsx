"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@electricademy/ui";

const PAGES = [
  ["/admin", "סקירה ותוכן"],
  ["/admin/community", "קהילה"],
  ["/admin/feedback", "דיווחים על טעויות"],
  ["/admin/media", "ספריית מדיה"],
  ["/admin/notes", "הערות ל-Claude"],
  ["/admin/history", "היסטוריה"],
  ["/admin/categories", "קטגוריות"],
  ["/admin/site", "טקסטים ופרטי האתר"],
  ["/admin/users", "משתמשים"],
] as const;

export function AdminNav({ waiting = {} }: { /** How much waits for a decision, by the address of the page. */ waiting?: Record<string, number> }) {
  const pathname = usePathname() ?? "/";
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);
  return (
    <nav aria-label="מרכז הניהול" className="mb-6 overflow-x-auto border-b border-slate-200 dark:border-slate-700">
      <ul className="flex gap-1">
        {PAGES.map(([href, name]) => (
          <li key={href}>
            <Link
              href={href}
              ref={pathname === href ? active : undefined}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center border-b-3 px-3 text-sm font-bold whitespace-nowrap",
                pathname === href ? "border-violet-700 text-violet-800 dark:border-violet-300 dark:text-violet-200" : "border-transparent hover:bg-violet-50 dark:hover:bg-violet-950",
              )}
            >
              {name}
              {(waiting[href] ?? 0) > 0 && (
                <span className="ms-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-violet-700 px-1 text-xs text-white dark:bg-violet-300 dark:text-slate-950">
                  {waiting[href]}
                  <span className="sr-only"> מחכים לבדיקה</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
