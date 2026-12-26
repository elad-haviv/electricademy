"use client";

import { useState } from "react";
import { chosen, ErrorLine, noWhy, Panel, useToggle, WhyFields } from "@/components/community/parts";
import { manageAction } from "@/components/community/styles";
import { useAct } from "@/components/community/useAct";
import { manageButtonClass } from "@/components/manage/styles";
import { clearProfile } from "@/lib/community/manage";

/** For managers: takes the picture and the text off a member's profile, and tells the member why. */
export function ClearProfile({ userId }: { userId: string }) {
  const { open, close, toggle } = useToggle<"clear">();
  const [why, setWhy] = useState(noWhy);
  const { busy, error, act } = useAct();
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open === "clear"} onClick={() => toggle("clear")} className={manageAction}>
        מחיקת התמונה והטקסט…
      </button>
      {open && (
        <Panel title="מחיקת התמונה והטקסט מהפרופיל" manage>
          <p className="text-sm">הכינוי וההודעות נשארים. בעל הפרופיל יקבל התראה עם הסיבה.</p>
          <WhyFields value={why} onChange={setWhy} who="בעל הפרופיל יראה אותה" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !why.reason} className={manageButtonClass("solid")} onClick={async () => (await act(() => clearProfile(userId, chosen(why)))) && close()}>
              מחיקה
            </button>
            <button type="button" className={manageButtonClass("quiet")} onClick={close}>
              ביטול
            </button>
          </div>
          <ErrorLine error={error} />
        </Panel>
      )}
    </div>
  );
}
