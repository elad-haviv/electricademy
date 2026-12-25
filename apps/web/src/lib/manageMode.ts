/** The two cookies of the management mode. They only choose what an admin is shown; for anyone else they do nothing. */
export const EDIT_COOKIE = "manage-edit";
export const VIEW_COOKIE = "manage-view";

/** Whom "visitor view" shows the site as. */
export const VIEW_MODES = { anonymous: "לא מחובר", free: "רשום בחינם", pro: "מנוי Pro" } as const;
export type ViewMode = keyof typeof VIEW_MODES;

export const viewMode = (value: string | undefined): ViewMode | null =>
  value !== undefined && Object.hasOwn(VIEW_MODES, value) ? (value as ViewMode) : null;
