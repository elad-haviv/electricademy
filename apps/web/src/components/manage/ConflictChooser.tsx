"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@electricademy/ui";
import { resolveConflicts } from "@/lib/edits/actions";
import type { BodyConflict } from "@/lib/edits/mdx";
import { ManageButton, manageButtonClass, StatusLine, useAction } from "./ui";

type Side = "mine" | "theirs";

/** Places that were changed both from the site and in the repository: the owner says which version stays. */
export function ConflictChooser({ kind, id, href, revision, conflicts }: { kind: "lesson" | "article"; id: string; href: string; revision: number; conflicts: BodyConflict[] }) {
  const [keep, setKeep] = useState<(Side | null)[]>(conflicts.map(() => null));
  const { busy, message, act } = useAction();
  const left = keep.filter((k) => k === null).length;
  return (
    <section aria-labelledby="conflicts" className="space-y-5">
      <h2 id="conflicts" className="text-xl font-bold">
        {conflicts.length === 1 ? "קטע אחד השתנה בינתיים" : `${conflicts.length} קטעים השתנו בינתיים`}
      </h2>
      <p>הקטעים האלה נערכו כאן וגם עודכנו בקוד האתר. עד הבחירה מבקרים רואים את הנוסח החדש, והנוסח שלך שמור.</p>
      {conflicts.map((c, i) => (
        <fieldset key={i} className="space-y-3 rounded-2xl p-4 ring-1 ring-slate-300 dark:ring-slate-600">
          <legend className="px-2 font-bold">קטע {i + 1}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {(["mine", "theirs"] as const).map((side) => (
              <label key={side} className={cn("block cursor-pointer space-y-2 rounded-xl p-3 ring-1", keep[i] === side ? "bg-violet-50 ring-2 ring-violet-600 dark:bg-violet-950" : "ring-slate-200 dark:ring-slate-700")}>
                <span className="flex min-h-8 items-center gap-2 font-bold">
                  <input type="radio" name={`conflict-${i}`} className="size-5" checked={keep[i] === side} onChange={() => setKeep((k) => k.map((x, n) => (n === i ? side : x)))} />
                  {side === "mine" ? "הנוסח שלי" : "הנוסח החדש"}
                </span>
                <span className="block text-sm leading-6 whitespace-pre-wrap">{c[side] || "(הקטע נמחק)"}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <ManageButton
          look="solid"
          disabled={busy || left > 0}
          onClick={() => act(() => resolveConflicts({ kind, id, revision, keep: keep as Side[] }), "נשמר. אפשר להמשיך לערוך.")}
        >
          שמירת הבחירה
        </ManageButton>
        <Link href={href} className={manageButtonClass("quiet")}>
          לא עכשיו
        </Link>
        <StatusLine message={message ?? (left ? { text: left === 1 ? "נשאר קטע אחד לבחירה" : `נשארו ${left} קטעים לבחירה` } : null)} />
      </div>
    </section>
  );
}
