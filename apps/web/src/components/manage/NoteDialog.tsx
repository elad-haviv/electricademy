"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/Modal";
import { sendNote } from "@/lib/edits/actions";
import { ManageButton, manageButtonClass, manageField, StatusLine, useAction } from "./ui";

/** A note for Claude about a page, or about one part of it. */
export function NoteDialog({ path, excerpt, onClose }: { path: string; excerpt: string | null; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  // the first try to close a dialog with text in it only warns
  const [leaving, setLeaving] = useState(false);
  const { busy, message, act } = useAction();
  return createPortal(
    <Modal title="הערה ל-Claude" size="lg" onClose={() => (note.trim() && !sent && !leaving ? setLeaving(true) : onClose())}>
      <form
        className="space-y-3 px-5 pb-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => sendNote({ path, excerpt, note }), "ההערה נשמרה. היא מחכה במרכז הניהול, ו-Claude יקרא אותה בעבודה הבאה על האתר.")) setSent(true);
        }}
      >
        {excerpt && <blockquote className="max-h-32 overflow-y-auto rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">{excerpt.slice(0, 400)}</blockquote>}
        {!sent && (
          <>
            <label className="block space-y-1.5 text-sm font-bold">
              מה לשנות או לבדוק?
              <textarea data-autofocus rows={5} value={note} onChange={(e) => setNote(e.target.value)} className={`${manageField} font-normal`} />
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={busy || note.trim().length < 3} className={manageButtonClass("solid")}>
                {busy ? "שולח..." : "שליחת ההערה"}
              </button>
              <ManageButton onClick={onClose}>ביטול</ManageButton>
            </div>
          </>
        )}
        <StatusLine message={message ?? (leaving && !sent ? { text: "ההערה עוד לא נשלחה. סגירה נוספת תמחק אותה.", error: true } : null)} />
      </form>
    </Modal>,
    document.body,
  );
}
