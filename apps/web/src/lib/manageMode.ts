/** Only chooses what an admin is shown; for anyone else it does nothing. */
export const VIEW_COOKIE = "manage-view";

/** Whom "visitor view" shows the site as. */
export const VIEW_MODES = { anonymous: "לא מחובר", free: "רשום בחינם", pro: "מנוי Pro" } as const;
export type ViewMode = keyof typeof VIEW_MODES;

export const viewMode = (value: string | undefined): ViewMode | null =>
  value !== undefined && Object.hasOwn(VIEW_MODES, value) ? (value as ViewMode) : null;
