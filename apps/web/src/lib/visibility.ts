import "server-only";
import { cache } from "react";
import { isLessonPublic, isPublic, type Publishable } from "@electricademy/content";
import { getModule } from "./edits/catalog";
import { canManage, getViewMode } from "./session";

/**
 * Who sees what is not public yet. A track, a course or an article is shown to everyone only with
 * `public: true`; without it, only the site's admins (role "admin" in the user table) see it, marked with
 * HiddenBadge. For everyone else it does not exist: not in a list, and a 404 at its address.
 * An admin in "visitor view" sees what the visitor sees. See docs/ARCHITECTURE.md, "Public or not".
 */
export const seesHidden = cache(async (): Promise<boolean> => (await canManage()) && (await getViewMode()) === null);

/** May the person behind this request know that the item exists? */
export async function canView(item: Publishable): Promise<boolean> {
  return isPublic(item) || (await seesHidden());
}

/** The items of a list that the person behind this request may see. */
export async function visibleTo<T extends Publishable>(items: readonly T[]): Promise<T[]> {
  return items.every(isPublic) || (await seesHidden()) ? [...items] : items.filter(isPublic);
}

/** Is this the path of a lesson that the person behind this request may see? */
export async function canViewLesson(path: string): Promise<boolean> {
  const [track = "", module = "", lesson = "", ...rest] = path.split("/");
  const found = await getModule(track, module);
  const ref = found?.module.lessons.find((l) => l.slug === lesson);
  if (!found || !ref || rest.length > 0) return false;
  return isLessonPublic(found.track, found.module, ref) || (await seesHidden());
}
