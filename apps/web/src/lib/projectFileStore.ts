import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, projectFiles } from "@electricademy/db";
import { emptyProjectFile, PROJECT_COURSE, projectFileSchema, type ProjectFileData, type ProjectFileState } from "./projectFile";

/** The user's project file, or an empty one at revision 0 when nothing was saved yet (or the stored data is unreadable). */
export async function readProjectFile(userId: string): Promise<ProjectFileState> {
  const [row] = await getDb()
    .select({ data: projectFiles.data, revision: projectFiles.revision })
    .from(projectFiles)
    .where(and(eq(projectFiles.userId, userId), eq(projectFiles.course, PROJECT_COURSE)))
    .limit(1);
  if (!row) return { data: emptyProjectFile(), revision: 0 };
  const parsed = projectFileSchema.safeParse(row.data);
  // Never hand the client data it cannot render; an unreadable file is kept in the database untouched.
  if (!parsed.success) throw new Error("The stored project file does not match the current schema");
  return { data: parsed.data, revision: row.revision };
}

export type WriteResult = { ok: true; state: ProjectFileState } | { ok: false; conflict: ProjectFileState };

/**
 * Stores `data` if the file is still at `baseRevision` (0 = not saved yet). When another device saved in the
 * meantime nothing is written and the current file is returned, so the caller can show it instead of overwriting it.
 */
export async function writeProjectFile(userId: string, baseRevision: number, data: ProjectFileData): Promise<WriteResult> {
  const db = getDb();
  if (baseRevision === 0) {
    const inserted = await db
      .insert(projectFiles)
      .values({ userId, course: PROJECT_COURSE, data, revision: 1 })
      .onConflictDoNothing()
      .returning({ revision: projectFiles.revision });
    if (inserted.length > 0) return { ok: true, state: { data, revision: 1 } };
  } else {
    const updated = await db
      .update(projectFiles)
      .set({ data, revision: baseRevision + 1, updatedAt: new Date() })
      .where(and(eq(projectFiles.userId, userId), eq(projectFiles.course, PROJECT_COURSE), eq(projectFiles.revision, baseRevision)))
      .returning({ revision: projectFiles.revision });
    if (updated.length > 0) return { ok: true, state: { data, revision: baseRevision + 1 } };
  }
  return { ok: false, conflict: await readProjectFile(userId) };
}
