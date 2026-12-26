"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/Modal";
import { MediaLibrary, MediaThumb, type Picked } from "./MediaLibrary";
import { ManageButton, manageField, StatusLine } from "./ui";

export interface MediaAttrs {
  src: string;
  kind: "image" | "video" | "file";
  alt: string;
  caption: string;
  width: "full" | "medium" | "small";
}

const NAMES = { image: "התמונה", video: "הסרטון", file: "הקובץ" };

/**
 * Picks a file from the media library, the site's pictures or the computer. With `details` it goes on to the
 * description, the caption and the width, for a file that goes into a text; `edit` opens those for one already there,
 * and the file itself can be changed for another.
 */
export function MediaPicker({ only, details, edit, files, onPick, onClose }: { /** Uploaded at once, e.g. a pasted screenshot. */ files?: File[]; only?: "image"; details?: boolean; edit?: MediaAttrs; onPick: (m: MediaAttrs) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<MediaAttrs | null>(edit ?? null);
  /** The file is changed for another; the caption and the width stay. */
  const [replacing, setReplacing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [warned, setWarned] = useState(false);
  const [decorative, setDecorative] = useState(Boolean(edit && edit.kind === "image" && !edit.alt));

  const open = (m: Picked) => {
    const next: MediaAttrs = { src: m.src, kind: m.kind, alt: m.alt || (m.kind === "file" ? m.name : ""), caption: edit?.caption ?? "", width: edit?.width || "full" };
    if (!details) return onPick(next);
    setDecorative(false);
    setChosen(next);
  };
  const missing = chosen !== null && !chosen.alt.trim() && !decorative;
  // an upload, or a description that was typed, is not lost to a tap beside the dialog
  const atRisk = uploading || (chosen !== null && (!edit || chosen.src !== edit.src));

  return createPortal(
    <Modal
      title={chosen ? `פרטי ${NAMES[chosen.kind]}` : edit ? "החלפת הקובץ" : only ? "בחירת תמונה" : "הוספת מדיה"}
      size="lg"
      className="max-h-[92dvh]"
      onClose={() => (atRisk && !warned ? setWarned(true) : onClose())}
    >
      <div className="overflow-y-auto px-5 pb-5">
        {warned && <StatusLine className="mb-3" message={{ text: uploading ? "ההעלאה עוד לא הסתיימה. סגירה נוספת תעצור אותה." : "הקובץ עוד לא נוסף לעמוד. סגירה נוספת תבטל.", error: true }} />}
        {/* kept behind the details, so that going back finds the same place */}
        <div hidden={chosen !== null}>{(!edit || replacing) && <MediaLibrary only={only} files={files} onOpen={open} onUploading={setUploading} />}</div>
        {chosen && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              // the page's own editor form, if there is one, is not this one
              e.stopPropagation();
              if (!missing) onPick({ ...chosen, alt: decorative ? "" : chosen.alt.trim(), caption: chosen.caption.trim() });
            }}
          >
            <MediaThumb kind={chosen.kind} src={chosen.src} className="mx-auto h-48 w-full rounded-xl" />
            <label className="block space-y-1.5 text-sm font-bold">
              {chosen.kind === "file" ? "שם הקובץ לתצוגה" : `תיאור ${NAMES[chosen.kind]}`}
              <input data-autofocus value={chosen.alt} maxLength={500} disabled={decorative} onChange={(e) => setChosen({ ...chosen, alt: e.target.value })} className={manageField} />
              {chosen.kind !== "file" && <span className="block font-normal text-slate-600 dark:text-slate-400">מה רואים כאן, למי שלא רואה.</span>}
            </label>
            {chosen.kind === "image" && (
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="size-5" checked={decorative} onChange={(e) => setDecorative(e.target.checked)} />
                תמונה לקישוט בלבד, בלי תיאור
              </label>
            )}
            {chosen.kind !== "file" && (
              <>
                <label className="block space-y-1.5 text-sm font-bold">
                  כיתוב מתחת (לא חובה)
                  <input value={chosen.caption} maxLength={500} onChange={(e) => setChosen({ ...chosen, caption: e.target.value })} className={manageField} />
                </label>
                <label className="block space-y-1.5 text-sm font-bold">
                  רוחב
                  <select value={chosen.width || "full"} onChange={(e) => setChosen({ ...chosen, width: e.target.value as MediaAttrs["width"] })} className={manageField}>
                    <option value="full">מלא</option>
                    <option value="medium">בינוני</option>
                    <option value="small">קטן</option>
                  </select>
                </label>
              </>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <ManageButton look="solid" type="submit" disabled={missing}>
                {edit ? "עדכון" : "הוספה לעמוד"}
              </ManageButton>
              <ManageButton
                onClick={() => {
                  setReplacing(true);
                  setChosen(null);
                }}
              >
                {edit && !replacing ? "החלפת הקובץ" : "חזרה לספרייה"}
              </ManageButton>
              {missing && <span className="text-sm">צריך תיאור, או סימון שהתמונה לקישוט.</span>}
            </div>
          </form>
        )}
      </div>
    </Modal>,
    document.body,
  );
}
