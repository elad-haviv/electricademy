"use client";

import { useState } from "react";
import { Chips, ErrorLine } from "@/components/community/parts";
import { useAct } from "@/components/community/useAct";
import { ManageButton } from "@/components/manage/ui";
import { manageField } from "@/components/manage/styles";
import { decideFeedback, markFixed, undoFeedback } from "@/lib/feedback/actions";
import { REJECT_REASONS, type RejectReason } from "@/lib/feedback/labels";
import { XP_KINDS } from "@/lib/xp";

/** Accept or reject, each with words to the reporter if there is something to say. */
export function Decide({ id, own }: { id: number; /** The manager's own report: no XP and no notification. */ own: boolean }) {
  const [open, setOpen] = useState<"accept" | "reject" | null>(null);
  const [reason, setReason] = useState<RejectReason | null>(null);
  const [answer, setAnswer] = useState("");
  const { busy, error, setError, act } = useAct();
  const show = (what: typeof open) => {
    setError(null);
    setOpen(open === what ? null : what);
  };
  const needsWords = open === "reject" && reason === "other";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ManageButton look="solid" disabled={busy} onClick={() => act(() => decideFeedback(id, { accept: true, answer: open === "accept" ? answer : undefined }))}>
          {own ? "קבלה" : `קבלה ו־${XP_KINDS.feedback} XP`}
        </ManageButton>
        <ManageButton aria-expanded={open === "reject"} disabled={busy} onClick={() => show("reject")}>
          דחייה
        </ManageButton>
        {!own && (
          <ManageButton look="quiet" aria-expanded={open === "accept"} disabled={busy} onClick={() => show("accept")}>
            קבלה עם תשובה למדווח
          </ManageButton>
        )}
      </div>
      {open && (
        <div className="space-y-3 rounded-xl bg-violet-50 p-4 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:ring-violet-800">
          {open === "reject" && <Chips legend="סיבה (המדווח יראה אותה)" options={REJECT_REASONS} value={reason} onChange={setReason} />}
          <label className="block text-sm">
            <span className="mb-1 block font-bold">כמה מילים למדווח {needsWords ? "(חובה)" : "(לא חובה)"}</span>
            <textarea rows={2} maxLength={1000} value={answer} onChange={(e) => setAnswer(e.target.value)} className={manageField} />
          </label>
          {open === "accept" ? (
            <ManageButton look="solid" disabled={busy} onClick={() => act(() => decideFeedback(id, { accept: true, answer }))}>
              קבלה ושליחת התשובה
            </ManageButton>
          ) : (
            <ManageButton look="solid" disabled={busy || !reason || (needsWords && !answer.trim())} onClick={() => reason && act(() => decideFeedback(id, { accept: false, reason, answer }))}>
              דחיית הדיווח
            </ManageButton>
          )}
        </div>
      )}
      <ErrorLine error={error} />
    </div>
  );
}

/** After the decision: the content was corrected, and the way back. */
export function AfterDecision({ id, accepted, fixed }: { id: number; accepted: boolean; fixed: boolean }) {
  const { busy, error, act } = useAct();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {accepted && (
          <ManageButton look={fixed ? "quiet" : "solid"} disabled={busy} onClick={() => act(() => markFixed(id, !fixed))}>
            {fixed ? "עוד לא תוקן" : "תיקנתי"}
          </ManageButton>
        )}
        <ManageButton look="quiet" disabled={busy} onClick={() => act(() => undoFeedback(id))}>
          ביטול ההחלטה
        </ManageButton>
      </div>
      <ErrorLine error={error} />
    </div>
  );
}
