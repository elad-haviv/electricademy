import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getModule, isLessonPublic, isPublic, type Publishable } from "@electricademy/content";
import { getDb, users } from "@electricademy/db";
import { getSessionUser } from "./session";

/**
 * Who sees what is not public yet. A track, a course or an article is shown to everyone only with
 * `public: true`; without it, only the site's admins (role "admin" in the user table) see it, marked with
 * HiddenBadge. For everyone else it does not exist: not in a list, and a 404 at its address.
 * See docs/ARCHITECTURE.md, "Public or not".
 */
export const isAdmin = cache(async (): Promise<boolean> => {
  const user = await getSessionUser();
  if (!user) return false;
  try {
    const [row] = await getDb().select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
    return row?.role === "admin";
  } catch (error) {
    // the home page and the articles must not go down with the database
    console.error("[visibility] could not read the user's role", error);
    return false;
  }
});

/** May the person behind this request know that the item exists? */
export async function canView(item: Publishable): Promise<boolean> {
  return isPublic(item) || (await isAdmin());
}

/** The items of a list that the person behind this request may see. */
export async function visibleTo<T extends Publishable>(items: readonly T[]): Promise<T[]> {
  return items.every(isPublic) || (await isAdmin()) ? [...items] : items.filter(isPublic);
}

/** Is this the path of a lesson that the person behind this request may see? */
export async function canViewLesson(path: string): Promise<boolean> {
  const [track = "", module = "", lesson = "", ...rest] = path.split("/");
  const found = getModule(track, module);
  const ref = found?.module.lessons.find((l) => l.slug === lesson);
  if (!found || !ref || rest.length > 0) return false;
  return isLessonPublic(found.track, found.module, ref) || (await isAdmin());
}
