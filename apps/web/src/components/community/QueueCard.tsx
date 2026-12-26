"use client";

import { useState } from "react";
import { hideMessage, dismissReports, suspendMember } from "@/lib/community/manage";
import { SUSPENSIONS, type Suspension } from "@/lib/community/labels";
import { ManageButton } from "@/components/manage/ui";
import { chosen, Chips, ErrorLine, noWhy, WhyFields, type Why } from "./parts";
import { useAct } from "./useAct";

/** What can be decided about a reported message without leaving the list. Editing is done in the discussion itself. */
export function QueueTools({ target, hidden, author }: { target: { type: "thread" | "post"; id: number }; hidden: boolean; author: { id: string; name: string; manager: boolean } }) {
  const [open, setOpen] = useState<"hide" | "suspend" | null>(null);
  const [why, setWhy] = useState<Why>(noWhy);
  const [period, setPeriod] = useState<Suspension | null>(null);
  const { busy, error, act } = useAct();
  const show = (what: typeof open) => {
    setWhy(noWhy);
    setOpen(open === what ? null : what);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ManageButton disabled={busy} onClick={() => act(() => dismissReports(target))}>
          ההודעה בסדר
        </ManageButton>
        {!hidden && (
          <ManageButton aria-expanded={open === "hide"} onClick={() => show("hide")}>
            הסתרה
          </ManageButton>
        )}
        {!author.manager && (
          <ManageButton look="quiet" aria-expanded={open === "suspend"} onClick={() => show("suspend")}>
            השעיית הכותב
          </ManageButton>
        )}
      </div>
      {open && (
        <div className="space-y-3 rounded-xl bg-violet-50 p-4 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:ring-violet-800">
          {open === "suspend" && <Chips legend={`השעיית הכתיבה של ${author.name}: לכמה זמן`} options={SUSPENSIONS} value={period} onChange={setPeriod} />}
          <WhyFields value={why} onChange={setWhy} who={open === "suspend" ? "רק המושעה יראה אותה" : undefined} />
          <ManageButton
            look="solid"
            disabled={busy || !why.reason || (open === "suspend" && !period)}
            onClick={async () => (await act(() => (open === "hide" ? hideMessage(target, chosen(why)) : suspendMember(author.id, period!, chosen(why))))) && setOpen(null)}
          >
            {open === "hide" ? "הסתרת ההודעה" : "השעיה"}
          </ManageButton>
        </div>
      )}
      <ErrorLine error={error} />
    </div>
  );
}
