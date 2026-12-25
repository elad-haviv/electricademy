"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { layoutSchema, type CategoryKind, type CategoryLayout } from "./categories";
import { writeLayout } from "./categoryStore";
import { canManage } from "./session";

const inputSchema = z.object({ kind: z.enum(["tracks", "articles"]), layout: layoutSchema, revision: z.number().int().min(0) });

export async function saveCategories(kind: CategoryKind, layout: CategoryLayout, revision: number): Promise<{ revision: number } | { error: string }> {
  if (!(await canManage())) return { error: "רק מנהל האתר יכול לשנות קטגוריות. אולי צריך להתחבר מחדש." };
  const parsed = inputSchema.safeParse({ kind, layout, revision });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "קלט לא תקין" };
  try {
    const saved = await writeLayout(parsed.data.kind, parsed.data.layout, parsed.data.revision);
    if (saved === null) return { error: "הקטגוריות נשמרו בינתיים ממקום אחר. רעננו את העמוד ונסו שוב." };
    revalidatePath("/", "layout");
    return { revision: saved };
  } catch (error) {
    console.error("[categories] save failed", error);
    return { error: "השמירה נכשלה. נסו שוב בעוד רגע." };
  }
}
