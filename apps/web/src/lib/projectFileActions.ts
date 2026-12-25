"use server";

import { z } from "zod";
import { can } from "@electricademy/auth";
import { getModule } from "./edits/catalog";
import { FINAL_PROJECT_TRACK, requiredFeature } from "@electricademy/content";
import { circuitSchema, draftSchema, electricalChange, loadSchema, MAIN_BOARD_ID, panelLinksValid, panelSchema, type ProjectFileState } from "./projectFile";
import { sheetSchema } from "./projectSheets";
import { SHEETS } from "./sheetDefs";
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
  drafts: z.array(draftSchema).max(400),
  simultaneity: z.number().gt(0).max(1),
  simultaneityNote: z.string().trim().max(300).default(""),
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
  const { baseRevision, panels, loads, drafts, simultaneity, simultaneityNote } = parsed.data;

  const panelIds = new Set(panels.map((p) => p.id));
  if (panelIds.size !== panels.length) return { ok: false, error: "invalid", message: "שני לוחות עם אותו מזהה" };
  if (new Set(loads.map((l) => l.id)).size !== loads.length) return { ok: false, error: "invalid", message: "שתי שורות עם אותו מזהה" };
  if ([...loads, ...drafts].some((l) => !panelIds.has(l.panel))) return { ok: false, error: "invalid", message: "שורה שמשויכת ללוח שאינו קיים" };
  if (!panelIds.has(MAIN_BOARD_ID)) return { ok: false, error: "invalid", message: "חסרה השורה של הלוח הראשי" };
  if (!panelLinksValid(panels)) return { ok: false, error: "invalid", message: "לוח שמוזן מלוח שאינו קיים, או מעצמו" };

  const current = await readProjectFile(user.id);
  if (current.revision !== baseRevision) {
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: current };
  }
  const next = { ...current.data, panels, loads, drafts, simultaneity, simultaneityNote };
  // The table saves itself while the learner types, so only a change that can move a current marks the circuit cards for re-checking.
  if (electricalChange(current.data, next)) next.loadsRevision += 1;
  const result = await writeProjectFile(user.id, baseRevision, next);
  if (!result.ok) {
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: result.conflict };
  }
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
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: current };
  }
  // The segment before this one must be another saved card, and the chain must not come back to this card.
  for (let at = circuit.upstreamId, steps = 0; at !== null; at = current.data.circuits[at]?.upstreamId ?? null, steps++) {
    if (at === circuit.id || !current.data.circuits[at] || steps > 50) return { ok: false, error: "invalid", message: "הקטע הקודם במסלול אינו כרטיס שמור אחר" };
  }
  const result = await writeProjectFile(user.id, baseRevision, {
    ...current.data,
    circuits: {
      ...current.data.circuits,
      [circuit.id]: { ...circuit, loadsRevision: current.data.loadsRevision, savedAt: new Date().toISOString() },
    },
  });
  if (!result.ok) {
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: result.conflict };
  }
  return { ok: true, state: result.state };
}

const sheetInput = z.object({
  baseRevision: z.number().int().min(0),
  id: z.string().max(24),
  sheet: sheetSchema,
});

/** Saves one worksheet. The opening unit's sheets are open like the unit itself; the others need the course. */
export async function saveSheet(input: z.input<typeof sheetInput>): Promise<SaveResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "signed-out", message: "כדי לשמור את הגיליון צריך להתחבר" };
  const parsed = sheetInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", message: firstIssue(parsed.error) };
  const { baseRevision, id, sheet } = parsed.data;
  const def = SHEETS.find((s) => s.id === id);
  if (!def) return { ok: false, error: "invalid", message: "אין גיליון כזה" };
  const course = await getModule(FINAL_PROJECT_TRACK, def.unit);
  if (!course || !can(await getCurrentAccess(), requiredFeature(course.track, course.module))) return { ok: false, error: "locked", message: "היחידה הזאת היא חלק מהקורס בתשלום" };
  const keys = new Set(def.fields.map((f) => f.key));
  if (sheet.rows.some((r) => Object.keys(r.values).some((k) => !keys.has(k)))) return { ok: false, error: "invalid", message: "יש בגיליון שדה לא מוכר. טענו את הדף מחדש" };
  if (new Set(sheet.rows.map((r) => r.id)).size !== sheet.rows.length) return { ok: false, error: "invalid", message: "שתי שורות עם אותו מזהה" };

  const current = await readProjectFile(user.id);
  if (current.revision !== baseRevision) {
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: current };
  }
  const result = await writeProjectFile(user.id, baseRevision, { ...current.data, sheets: { ...current.data.sheets, [id]: sheet } });
  if (!result.ok) {
    return { ok: false, error: "conflict", message: "התיק השתנה בינתיים במכשיר אחר, או בלשונית אחרת.", state: result.conflict };
  }
  return { ok: true, state: result.state };
}
