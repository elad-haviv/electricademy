import { cn } from "@electricademy/ui";

/** Violet marks what only the site's managers see and can do. */
export const manageButton = {
  solid: "[--plate:var(--color-violet-700)] text-white hover:[--plate:var(--color-violet-800)] dark:[--plate:var(--color-violet-300)] dark:text-slate-950 dark:hover:[--plate:var(--color-violet-200)]",
  outline:
    "[--plate:var(--color-violet-100)] text-violet-800 hover:[--plate:var(--color-violet-200)] dark:[--plate:var(--color-violet-950)] dark:text-violet-200 dark:hover:[--plate:var(--color-violet-900)]",
  quiet: "text-violet-800 underline underline-offset-4 hover:bg-violet-50 dark:text-violet-200 dark:hover:bg-violet-950",
};

/** Plates like the site's other buttons, in violet. */
export function manageButtonClass(look: keyof typeof manageButton = "outline", className?: string) {
  return cn(
    "inline-flex min-h-10 items-center justify-center gap-2 plate px-4 text-sm font-bold whitespace-nowrap transition disabled:pointer-events-none disabled:opacity-50",
    manageButton[look],
    className,
  );
}

/*
 * Buttons with an icon only have no frame, and a full circle behind them when the mouse is on them (Elad, 26.12.2026).
 * Each must have an aria-label.
 */
const circle = "inline-flex shrink-0 items-center justify-center rounded-full transition-colors";

/** With room for a finger: the bars and the dialogs. */
export const iconButtonClass =
  `${circle} size-11 text-violet-800 hover:bg-violet-100 disabled:opacity-30 dark:text-violet-200 dark:hover:bg-violet-900`;

export const manageField =
  "w-full rounded-xl bg-slate-100 px-3 py-2 text-base text-slate-900 focus:outline-2 focus:outline-violet-600 dark:bg-slate-950 dark:text-slate-100 dark:focus:outline-violet-300 field-line";

/** A small button in a row of the side column of a reading page, where there is little width. */
export const rowToolClass =
  `${circle} my-1 size-7 text-violet-700/80 hover:bg-violet-100 hover:text-violet-800 disabled:opacity-40 dark:text-violet-300/90 dark:hover:bg-violet-900 dark:hover:text-violet-200`;

/** The small pencil after a text. It takes no height of its own, so the lines stay as a visitor sees them. */
export const pencilClass =
  `${circle} -my-1.5 ms-0.5 size-6 align-middle text-violet-600 hover:bg-violet-500/20 dark:text-violet-300 [.on-dark_&]:text-violet-300 [.bg-spark-400_&]:text-violet-900! lg:[.reading-header_&]:text-violet-300`;

/** A small icon in the corner of a card or of the sheet. */
export const cornerToolClass =
  `${circle} size-8 text-violet-700 hover:bg-violet-100 disabled:opacity-50 dark:text-violet-200 dark:hover:bg-violet-900`;

/** On a picture or a dark block, in both colour schemes. The dark circle melts into a dark block and keeps the icon clear on a bright picture. */
export const imageToolClass = `${circle} size-8 bg-slate-950/60 text-white hover:bg-white hover:text-violet-700 disabled:opacity-50`;
