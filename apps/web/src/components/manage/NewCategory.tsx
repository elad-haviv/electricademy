"use client";

import { useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { chip } from "@/components/categories/chip";
import type { CategoryKind } from "@/lib/categories";
import { addCategory, restoreCategories } from "@/lib/edits/actions";
import { notify } from "./inlineStore";
import { call } from "./ui";

const tool = "inline-flex size-7 items-center justify-center rounded-full text-violet-700 hover:bg-violet-100 disabled:opacity-40 dark:text-violet-300 dark:hover:bg-violet-900";

/** The + at the end of a row of categories: a new one is typed in its place. */
export function NewCategory({ kind }: { kind: CategoryKind }) {
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const close = () => {
    setName(null);
    requestAnimationFrame(() => plus.current?.focus());
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const typed = name?.trim();
    if (!typed || busy) return;
    setBusy(true);
    const r = await call(() => addCategory(kind, typed));
    setBusy(false);
    if (!r.ok) return notify({ text: r.error, error: true });
    notify({
      text: `הקטגוריה "${typed}" נוספה. מבקרים יראו אותה כשיהיה בה ${kind === "tracks" ? "מסלול" : "מאמר"}.`,
      undo: () => restoreCategories(kind, r.before, r.revision),
    });
    close();
  }

  if (name === null) {
    return (
      <button ref={plus} type="button" aria-label="הוספת קטגוריה" title="הוספת קטגוריה" onClick={() => setName("")} className={cn(tool, "size-9 self-center")}>
        <Plus className="size-5" aria-hidden />
      </button>
    );
  }
  return (
    <form onSubmit={add} onKeyDown={(e) => e.key === "Escape" && close()} className={cn(chip(false), "gap-1 border-violet-600! py-1! pe-1.5! dark:border-violet-300!")}>
      <input
        autoFocus
        value={name}
        maxLength={60}
        aria-label="שם הקטגוריה החדשה"
        placeholder="שם הקטגוריה"
        onChange={(e) => setName(e.target.value)}
        className="w-36 bg-transparent text-base font-bold outline-none md:text-sm"
      />
      <button type="submit" aria-label="הוספה" title="הוספה" disabled={busy || !name.trim()} className={tool}>
        <Check className="size-4" aria-hidden />
      </button>
      <button type="button" aria-label="ביטול" title="ביטול" onClick={close} className={tool}>
        <X className="size-4" aria-hidden />
      </button>
    </form>
  );
}
