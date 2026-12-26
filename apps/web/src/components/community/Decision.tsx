"use client";

import { useState } from "react";
import { cn } from "@electricademy/ui";
import { appeal } from "@/lib/community/actions";
import { answerAppeal, purgeOriginal, restoreOriginal, unsuspendMember } from "@/lib/community/manage";
import { ManageButton } from "@/components/manage/ui";
import { ErrorLine } from "./parts";
import { field, quietButton } from "./styles";
import { useAct } from "./useAct";

/** "I disagree": one appeal for each decision, written where the decision is shown. */
export function AppealForm({ logId }: { logId: number }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { busy, error, act } = useAct();
  if (!open)
    return (
      <button type="button" className={cn(quietButton, "-ms-2.5 underline underline-offset-4")} onClick={() => setOpen(true)}>
        ערעור על ההחלטה
      </button>
    );
  return (
    <div className="mt-2 space-y-2">
      <label className="block">
        <span className="mb-1 block font-bold">למה לדעתך ההחלטה לא נכונה?</span>
        <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={cn(field, "h-auto! w-full py-2")} />
      </label>
      <ErrorLine error={error} />
      <button type="button" disabled={busy || !text.trim()} className={cn(quietButton, "ring-1 ring-control dark:ring-control-dark")} onClick={async () => (await act(() => appeal(logId, text))) && setOpen(false)}>
        שליחת הערעור
      </button>
      <button type="button" className={quietButton} onClick={() => setOpen(false)}>
        ביטול
      </button>
    </div>
  );
}

/** Next to an original that a manager's edit replaced. */
export function OriginalTools({ logId }: { logId: number }) {
  const { busy, error, act } = useAct();
  const [sure, setSure] = useState(false);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <ManageButton disabled={busy} onClick={() => act(() => restoreOriginal(logId))}>
        החזרת הנוסח המקורי
      </ManageButton>
      {sure ? (
        <>
          <span className="text-sm font-semibold">המקור יימחק ואי אפשר יהיה להחזיר אותו.</span>
          <ManageButton look="solid" disabled={busy} onClick={() => act(() => purgeOriginal(logId))}>
            מחיקה לצמיתות
          </ManageButton>
          <ManageButton look="quiet" onClick={() => setSure(false)}>
            ביטול
          </ManageButton>
        </>
      ) : (
        <ManageButton look="quiet" onClick={() => setSure(true)}>
          מחיקת המקור לצמיתות
        </ManageButton>
      )}
      <ErrorLine error={error} />
    </div>
  );
}

export function AnswerAppeal({ logId }: { logId: number }) {
  const [text, setText] = useState("");
  const { busy, error, act } = useAct();
  return (
    <div className="space-y-2">
      <label className="block text-sm">
        <span className="mb-1 block font-bold">תשובה לכותב (חובה כשדוחים)</span>
        <textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={cn(field, "h-auto! w-full py-2")} />
      </label>
      <ErrorLine error={error} />
      <div className="flex flex-wrap gap-2">
        <ManageButton look="solid" disabled={busy} onClick={() => act(() => answerAppeal(logId, true, text))}>
          קבלת הערעור וביטול ההחלטה
        </ManageButton>
        <ManageButton disabled={busy || !text.trim()} onClick={() => act(() => answerAppeal(logId, false, text))}>
          דחיית הערעור
        </ManageButton>
      </div>
    </div>
  );
}

export function EndSuspension({ userId }: { userId: string }) {
  const { busy, error, act } = useAct();
  return (
    <>
      <ManageButton disabled={busy} onClick={() => act(() => unsuspendMember(userId))}>
        ביטול ההשעיה
      </ManageButton>
      <ErrorLine error={error} />
    </>
  );
}
