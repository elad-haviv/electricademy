import { cn } from "@electricademy/ui";

/** Violet marks what only the site's managers see and can do. */
export const manageButton = {
  solid: "bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-300 dark:text-slate-950 dark:hover:bg-violet-200",
  outline:
    "bg-white text-violet-800 ring-1 ring-violet-600 hover:bg-violet-50 dark:bg-slate-900 dark:text-violet-200 dark:ring-violet-400 dark:hover:bg-violet-950",
  quiet: "text-violet-800 underline underline-offset-4 hover:bg-violet-50 dark:text-violet-200 dark:hover:bg-violet-950",
};

export function manageButtonClass(look: keyof typeof manageButton = "outline", className?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold whitespace-nowrap transition disabled:pointer-events-none disabled:opacity-50",
    manageButton[look],
    className,
  );
}

/** A square button with an icon only; it must have an aria-label. */
export const iconButtonClass =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-violet-800 hover:bg-violet-50 disabled:opacity-30 dark:text-violet-200 dark:hover:bg-violet-950";

export const manageField =
  "w-full rounded-xl border border-control bg-white px-3 py-2 text-base text-slate-900 focus:outline-2 focus:outline-violet-600 dark:border-control-dark dark:bg-slate-950 dark:text-slate-100 dark:focus:outline-violet-300";
