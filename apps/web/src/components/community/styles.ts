/** Looks that the community's parts share. */
export const sheet = "rounded-2xl bg-white ring-1 ring-slate-200 lg:rounded-3xl dark:bg-slate-900 dark:ring-slate-800";

export const field =
  "h-11 rounded-xl border border-control bg-white px-3 text-base text-slate-900 focus:outline-2 focus:outline-brand-600 dark:border-control-dark dark:bg-slate-950 dark:text-slate-100 dark:focus:outline-brand-300";

/** A member's action: words with an icon, never an icon that has to be guessed. */
export const quietButton =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-200/70 disabled:opacity-50 md:min-h-9 dark:text-slate-200 dark:hover:bg-slate-800";

/** The same for what only managers see. */
export const manageAction =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold whitespace-nowrap text-violet-800 max-sm:gap-1 max-sm:text-[13px] sm:px-2.5 max-sm:[&_svg]:hidden hover:bg-violet-100 disabled:opacity-50 md:min-h-9 dark:text-violet-200 dark:hover:bg-violet-900";

/** The page's side column, as on the reading pages. */
export const withAside = "lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_17rem] min-[90rem]:grid-cols-[minmax(0,1fr)_19rem] min-[90rem]:gap-12";
