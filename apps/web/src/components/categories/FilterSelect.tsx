"use client";

import { startTransition, useOptimistic } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@electricademy/ui";
import { filterPill } from "./chip";

/** A filter of the page as a drop-down menu, where a row of chips would take too much room. The first option is the one that filters nothing. */
export function FilterSelect({ label, value, options }: { label: string; value: string; options: { key: string; name: string; href: string }[] }) {
  const router = useRouter();
  const [shown, show] = useOptimistic(value);
  const active = shown !== options[0]?.key;
  return (
    <span className="relative inline-flex max-w-full">
      <select
        aria-label={label}
        value={shown}
        onChange={(e) => {
          const chosen = options.find((o) => o.key === e.target.value)!;
          startTransition(() => {
            show(chosen.key);
            router.push(chosen.href, { scroll: false });
          });
        }}
        className={cn(filterPill(active), "appearance-none ps-4 pe-9 [field-sizing:content]")}
      >
        {options.map((o) => (
          <option key={o.key} value={o.key} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
            {o.name}
          </option>
        ))}
      </select>
      <ChevronDown className={cn("pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2", active ? "text-white dark:text-slate-900" : "text-slate-600 dark:text-slate-400")} aria-hidden />
    </span>
  );
}
