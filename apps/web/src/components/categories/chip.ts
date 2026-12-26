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
