"use client";

import { useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { saveField, undoLast } from "@/lib/edits/actions";
import { notify } from "./inlineStore";
import { MediaPicker } from "./MediaPicker";
import { cornerToolClass } from "./styles";
import { call } from "./ui";

export function ImageButtons({ fieldKey, name, revision, shown, onCards }: { fieldKey: string; name: string; revision: number; shown: boolean; /** The same picture is on the item's cards. */ onCards: boolean }) {
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save(src: string) {
    setPicking(false);
    setBusy(true);
    const r = await call(() => saveField({ key: fieldKey, value: src, revision, mode: "publish" }));
    setBusy(false);
    if (!r.ok) return notify({ text: r.error, error: true });
    notify({
      text: src ? "התמונה הוחלפה." : `התמונה הוסרה${onCards ? ", גם מהכרטיסים ברשימות" : ""}. הקובץ עצמו לא נמחק.`,
      undo: () => undoLast(fieldKey, r.revision),
    });
  }
  return (
    <>
      <button type="button" disabled={busy} aria-label={`${shown ? "החלפת" : "הוספת"} תמונה: ${name}`} title={shown ? "החלפת התמונה" : "הוספת תמונה"} onClick={() => setPicking(true)} className={cornerToolClass}>
        <ImagePlus className="size-4" aria-hidden />
      </button>
      {shown && (
        <button type="button" disabled={busy} aria-label={`הסרת התמונה: ${name}`} title="הסרת התמונה" onClick={() => save("")} className={cornerToolClass}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      )}
      {picking && <MediaPicker only="image" onClose={() => setPicking(false)} onPick={(m) => void save(m.src)} />}
    </>
  );
}
