"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can } from "@electricademy/auth";
import { circuitSchema, loadSchema, panelSchema, type ProjectFileState } from "./projectFile";
import { readProjectFile, writeProjectFile } from "./projectFileStore";
import { getCurrentAccess, getSessionUser } from "./session";

export type SaveResult =
  | { ok: true; state: ProjectFileState }
  /** `conflict`: the file was saved from another device since this copy was read; `state` is the current file. */
  | { ok: false; error: "signed-out" | "locked" | "invalid" | "conflict"; message: string; state?: ProjectFileState };

const loadsInput = z.object({
  baseRevision: z.number().int().min(0),
  panels: z.array(panelSchema).min(1).max(40),
  loads: z.array(loadSchema).max(400),
  simultaneity: z.number().gt(0).max(1),
});

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "הנתונים אינם תקינים";
}

/** Saves the load table (unit 1). Open to every signed-in user, like the unit itself. */
export async function saveLoadTable(input: z.input<typeof loadsInput>): Promise<SaveResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "signed-out", message: "כדי לשמור את הטבלה צריך להתחבר" };
  if (!can(await getCurrentAccess(), "final_project.preview")) return { ok: false, error: "locked", message: "אין גישה ליחידה" };
  const parsed = loadsInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", message: firstIssue(parsed.error) };
  const { baseRevision, panels, loads, simultaneity } = parsed.data;

  const panelIds = new Set(panels.map((p) => p.id));
  if (panelIds.size !== panels.length) return { ok: false, error: "invalid", message: "שני לוחות עם אותו מזהה" };
  if (new Set(loads.map((l) => l.id)).size !== loads.length) return { ok: false, error: "invalid", message: "שתי שורות עם אותו מזהה" };
  if (loads.some((l) => !panelIds.has(l.panel))) return { ok: false, error: "invalid", message: "שורה שמשויכת ללוח שאינו קיים" };

  const current = await readProjectFile(user.id);
  if (current.revision !== baseRevision) {
    return { ok: false, error: "conflict", message: "התיק נשמר בינתיים ממכשיר אחר. מוצג המצב השמור.", state: current };
  }
  const result = await writeProjectFile(user.id, baseRevision, {
    ...current.data,
    panels,
    loads,
    simultaneity,
    loadsRevision: current.data.loadsRevision + 1,
  });
  if (!result.ok) {
    return { ok: false, error: "conflict", message: "התיק נשמר בינתיים ממכשיר אחר. מוצג המצב השמור.", state: result.conflict };
  }
  revalidatePath("/my-project");
  return { ok: true, state: result.state };
}

const circuitInput = z.object({
  baseRevision: z.number().int().min(0),
  circuit: circuitSchema.omit({ loadsRevision: true, savedAt: true }),
});

/** Saves one circuit card (unit 7). Needs the course itself: Pro or the course's own purchase. */
export async function saveCircuitCard(input: z.input<typeof circuitInput>): Promise<SaveResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "signed-out", message: "כדי לשמור את הכרטיס צריך להתחבר" };
  if (!can(await getCurrentAccess(), "final_project")) return { ok: false, error: "locked", message: "היחידה הזאת היא חלק מהקורס בתשלום" };
  const parsed = circuitInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", message: firstIssue(parsed.error) };
  const { baseRevision, circuit } = parsed.data;

  const current = await readProjectFile(user.id);
  if (current.revision !== baseRevision) {
    return { ok: false, error: "conflict", message: "התיק נשמר בינתיים ממכשיר אחר. מוצג המצב השמור.", state: current };
  }
  const result = await writeProjectFile(user.id, baseRevision, {
    ...current.data,
    circuits: {
      ...current.data.circuits,
      [circuit.id]: { ...circuit, loadsRevision: current.data.loadsRevision, savedAt: new Date().toISOString() },
    },
  });
  if (!result.ok) {
    return { ok: false, error: "conflict", message: "התיק נשמר בינתיים ממכשיר אחר. מוצג המצב השמור.", state: result.conflict };
  }
  revalidatePath("/my-project");
  return { ok: true, state: result.state };
}
