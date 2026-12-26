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

/** A small button in a row of the side column of a reading page, where there is little width. */
export const rowToolClass =
  "inline-flex h-9 w-6 shrink-0 items-center justify-center rounded-md text-violet-700/80 hover:bg-violet-100 hover:text-violet-800 disabled:opacity-40 dark:text-violet-300/90 dark:hover:bg-violet-950 dark:hover:text-violet-200";

/** The small pencil after a text. It takes no height of its own, so the lines stay as a visitor sees them. */
export const pencilClass =
  "-my-1.5 ms-0.5 inline-flex size-6 items-center justify-center rounded-md align-middle text-violet-600 hover:bg-violet-500/15 dark:text-violet-300 [.on-dark_&]:text-violet-300 [.bg-spark-400_&]:text-violet-900! lg:[.reading-header_&]:text-violet-300";

/** A small icon on a picture or in the corner of a card. */
export const cornerToolClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/95 text-violet-700 shadow-sm ring-1 ring-violet-200 hover:bg-violet-50 disabled:opacity-50 dark:bg-slate-900/95 dark:text-violet-200 dark:ring-violet-800 dark:hover:bg-violet-950";
