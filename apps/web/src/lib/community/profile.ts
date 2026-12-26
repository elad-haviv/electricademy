/** Limits of the public profile. Browser-safe. */
export const BIO_MAX = 300;
/** Side of the picture, after the browser cut and shrank it. */
export const PICTURE_SIDE = 320;
export const PICTURE_MAX = 300 * 1024;

export const profileHref = (id: string) => `/u/${id}`;
