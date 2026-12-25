"use client";

import { useState } from "react";
import { FilePlus2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import { createArticle } from "@/lib/edits/actions";
import { ManageButton, manageButtonClass, manageField, StatusLine, useAction } from "./ui";

export function NewArticle({ categories }: { categories: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  /** Something was typed; the first try to close only warns. */
  const [typed, setTyped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { busy, message, act } = useAction();
  return (
    <>
      <ManageButton look="solid" onClick={() => setOpen(true)}>
        <FilePlus2 className="size-4" aria-hidden />
        מאמר חדש
      </ManageButton>
      {open && (
        <Modal title="מאמר חדש" size="lg" onClose={() => {
            if (typed && !leaving) return setLeaving(true);
            setOpen(false);
            setTyped(false);
            setLeaving(false);
          }}>
          <form
            className="space-y-4 px-5 pb-5"
            onInput={() => {
              setTyped(true);
              setLeaving(false);
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const text = (name: string) => String(data.get(name) ?? "");
              const made = await act(() => createArticle({ title: text("title"), summary: text("summary"), slug: text("slug"), category: text("category") }), "המאמר נוצר. עוברים לעריכה...");
              // a full load: the editor needs the article that was just made
              if (made) window.location.assign(made.href);
            }}
          >
            <p className="text-sm">המאמר נשאר מוסתר ממבקרים עד הפרסום.</p>
            <label className="block space-y-1.5 text-sm font-bold">
              שם המאמר
              <input name="title" required maxLength={160} data-autofocus className={manageField} />
            </label>
            <label className="block space-y-1.5 text-sm font-bold">
              תקציר
              <textarea name="summary" required maxLength={400} rows={2} className={manageField} />
            </label>
            <label className="block space-y-1.5 text-sm font-bold">
              כתובת באנגלית
              <input name="slug" required dir="ltr" placeholder="cable-sizing-basics" className={manageField} />
              <span className="block font-normal text-slate-600 dark:text-slate-400">אותיות באנגלית, ספרות ומקפים. אי אפשר לשנות אותה אחר כך.</span>
            </label>
            <label className="block space-y-1.5 text-sm font-bold">
              קטגוריה
              <select name="category" className={manageField}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={busy} className={manageButtonClass("solid")}>
              {busy ? "יוצר..." : "יצירת המאמר"}
            </button>
            <StatusLine message={message ?? (leaving ? { text: "המאמר עוד לא נוצר. סגירה נוספת תמחק את מה שכתבת.", error: true } : null)} />
          </form>
        </Modal>
      )}
    </>
  );
}
