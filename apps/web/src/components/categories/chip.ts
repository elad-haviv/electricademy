export const chip = (active: boolean) =>
  `inline-flex items-center rounded-md px-4 py-2 text-sm font-bold transition-colors ${
    active
      ? "bg-slate-900 text-white shadow-[inset_0_-3px_0_var(--color-spark-400)] dark:bg-white dark:text-slate-900"
      : "bg-brand-100/70 text-slate-800 hover:bg-brand-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
  }`;

/** A filter as a drop-down menu. Dark while it filters. */
export const filterPill = (active: boolean) =>
  `inline-flex min-h-10 max-w-full cursor-pointer items-center rounded-md text-base font-bold transition-colors md:text-sm ${
    active
      ? "bg-slate-900 text-white shadow-[inset_0_-3px_0_var(--color-spark-400)] dark:bg-white dark:text-slate-900"
      : "bg-brand-100/70 text-slate-800 hover:bg-brand-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
  }`;

/** The arrow at the end of a filter. */
export const filterArrow = (active: boolean) => `size-4 shrink-0 ${active ? "text-white dark:text-slate-900" : "text-slate-600 dark:text-slate-400"}`;

/** The list that a filter opens, the same for visitors and for managers. */
export const menuPanel =
  "absolute z-40 scroll-mt-20 scroll-mb-24 rounded-2xl bg-white p-2 text-sm text-slate-900 border-t-3 border-brand-400 shadow-xl outline-none dark:bg-slate-800 dark:text-slate-100";
export const menuRow = "flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-start font-semibold";
export const menuOption = `${menuRow} hover:bg-slate-100 dark:hover:bg-slate-700`;
export const menuCheck = (on: boolean) => `size-4 shrink-0 text-slate-700 dark:text-slate-300 ${on ? "" : "invisible"}`;

const MARGIN = 8;

/** Where on the page to open a list of this width: under its button, inside the screen. */
export function menuPlace(button: HTMLElement, width: number) {
  const r = button.getBoundingClientRect();
  const page = document.documentElement.clientWidth;
  const fits = Math.min(width, page - 2 * MARGIN);
  return { top: r.bottom + window.scrollY + 4, left: Math.min(Math.max(MARGIN, r.right - fits), page - fits - MARGIN), width: fits };
}
