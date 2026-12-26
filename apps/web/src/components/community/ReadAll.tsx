"use client";

import { markAllRead } from "@/lib/community/actions";
import { refreshBell } from "./Bell";
import { quietButton } from "./styles";
import { useAct } from "./useAct";

export function ReadAll() {
  const { busy, act } = useAct();
  return (
    <button type="button" disabled={busy} className={quietButton} onClick={async () => (await act(markAllRead)) && refreshBell()}>
      סימון הכול כנקרא
    </button>
  );
}
