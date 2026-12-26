"use client";

import { markAllRead } from "@/lib/community/actions";
import { refreshBell } from "./events";
import { quietButton } from "./styles";
import { useAct } from "./useAct";

export function ReadAll({ onDone }: { onDone?: () => void }) {
  const { busy, act } = useAct();
  return (
    <button type="button" disabled={busy} className={quietButton} onClick={async () => {
        if (!(await act(markAllRead))) return;
        refreshBell();
        onDone?.();
      }}>
      סימון הכול כנקרא
    </button>
  );
}
