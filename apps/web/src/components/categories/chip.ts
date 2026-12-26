export const chip = (active: boolean) =>
  `inline-flex items-center rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
    active
      ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
      : "border-slate-300 bg-white text-slate-700 hover:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-spark-400"
  }`;

/** A filter as a drop-down menu. Dark while it filters. */
export const filterPill = (active: boolean) =>
  `inline-flex min-h-10 max-w-full cursor-pointer items-center rounded-full border text-base font-bold transition-colors md:text-sm ${
    active
      ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
      : "border-slate-300 bg-white text-slate-700 hover:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-spark-400"
  }`;

/** The arrow at the end of a filter. */
export const filterArrow = (active: boolean) => `size-4 shrink-0 ${active ? "text-white dark:text-slate-900" : "text-slate-600 dark:text-slate-400"}`;

/** The list that a filter opens, the same for visitors and for managers. */
export const menuPanel =
  "absolute z-40 scroll-mt-20 scroll-mb-24 rounded-2xl border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
export const menuRow = "flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-start font-semibold";
export const menuOption = `${menuRow} hover:bg-slate-100 dark:hover:bg-slate-800`;
export const menuCheck = (on: boolean) => `size-4 shrink-0 text-slate-700 dark:text-slate-300 ${on ? "" : "invisible"}`;

const MARGIN = 8;

/** Where on the page to open a list of this width: under its button, inside the screen. */
export function menuPlace(button: HTMLElement, width: number) {
  const r = button.getBoundingClientRect();
  const page = document.documentElement.clientWidth;
  const fits = Math.min(width, page - 2 * MARGIN);
  return { top: r.bottom + window.scrollY + 4, left: Math.min(Math.max(MARGIN, r.right - fits), page - fits - MARGIN), width: fits };
}
