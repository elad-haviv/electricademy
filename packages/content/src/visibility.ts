/** Anything that can be published: a track, a course, an article. */
export interface Publishable {
  /** true = shown to everyone. Left out or false = only the site's admins see it. */
  public?: boolean;
}

/** Only an explicit `true` publishes, so new content, or a typo in the flag, stays hidden. */
export const isPublic = (item: Publishable): boolean => item.public === true;
