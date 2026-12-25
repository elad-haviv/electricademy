import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { ANONYMOUS_ACCESS, getAccess, type Access } from "@electricademy/auth";
import { getDb, users } from "@electricademy/db";
import { auth } from "@/auth";
import { EDIT_COOKIE, VIEW_COOKIE, viewMode, type ViewMode } from "./manageMode";

/** Who is really signed in, whatever "visitor view" says. For everything but managing the site use getSessionUser. */
export const getSignedInUser = cache(async () => {
  const session = await auth();
  return session?.user?.id ? { id: session.user.id, name: session.user.name ?? null, email: session.user.email ?? null } : null;
});

/**
 * May the person behind this request manage the site (role "admin" in the user table)? The check behind every
 * management action. What an admin sees of the site itself is up to seesHidden() in ./visibility.
 */
export const canManage = cache(async (): Promise<boolean> => {
  const user = await getSignedInUser().catch(() => null);
  if (!user) return false;
  try {
    const [row] = await getDb().select({ role: users.role }).from(users).where(eq(users.id, user.id)).limit(1);
    return row?.role === "admin";
  } catch (error) {
    // the home page and the articles must not go down with the database
    console.error("[session] could not read the user's role", error);
    return false;
  }
});

/** An admin who asked to see the site as a visitor sees it, and as which one. null for everyone else. */
export const getViewMode = cache(async (): Promise<ViewMode | null> => {
  const mode = viewMode((await cookies()).get(VIEW_COOKIE)?.value);
  return mode && (await canManage()) ? mode : null;
});

/** Is the admin editing right now? Then the pages carry their edit buttons. */
export const isEditing = cache(async (): Promise<boolean> => {
  if ((await cookies()).get(EDIT_COOKIE)?.value !== "1") return false;
  return (await canManage()) && !(await getViewMode());
});

/** The visitor of "visitor view" has an account with nothing in it, and nothing can be saved under it. */
const SAMPLE_VISITOR = { id: "sample-visitor", name: "מבקר לדוגמה", email: null };

export const getSessionUser = cache(async (): Promise<{ id: string; name: string | null; email: string | null } | null> => {
  const user = await getSignedInUser();
  if (!user) return null;
  const mode = await getViewMode();
  return mode === null ? user : mode === "anonymous" ? null : SAMPLE_VISITOR;
});

/** The account that something may be saved under. null when signed out, and in "visitor view", which only shows. */
export const getWriter = cache(async () => ((await getViewMode()) ? null : getSessionUser()));

export const getCurrentAccess = cache(async (): Promise<Access> => {
  const mode = await getViewMode();
  if (mode === "free" || mode === "pro") return { plan: mode, entitlements: new Set() };
  const user = await getSessionUser();
  if (!user) return ANONYMOUS_ACCESS;
  return getAccess(getDb(), user.id);
});
