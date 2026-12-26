import "server-only";
import { z } from "zod";
import { canManage, getSignedInUser } from "../session";
import { DocError } from "./mdx";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; reason?: "signed-out" | "stale" };

export const SIGNED_OUT = { ok: false, reason: "signed-out", error: "צריך להתחבר שוב. הטקסט לא יאבד." } as const;
export const STALE = { ok: false, reason: "stale", error: "התוכן השתנה בינתיים במקום אחר. צריך לרענן ולנסות שוב." } as const;
export const FAILED = { ok: false, error: "השמירה נכשלה. אפשר לנסות שוב." } as const;

/** Runs an action for the site's manager only. Every server action of the management goes through here. */
export async function manager<T extends object = object>(run: (userId: string) => Promise<Result<T>>): Promise<Result<T>> {
  const user = await getSignedInUser();
  if (!user || !(await canManage())) return SIGNED_OUT;
  try {
    return await run(user.id);
  } catch (error) {
    if (error instanceof DocError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "קלט לא תקין" };
    console.error("[edits] action failed", error);
    return FAILED;
  }
}
